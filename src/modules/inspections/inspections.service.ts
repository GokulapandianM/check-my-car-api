import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  Inspection,
  InspectionDocument,
} from '../../schemas/inspection.schema';
import { Booking, BookingDocument } from '../../schemas/booking.schema';
import {
  TemplateItem,
  TemplateSection,
} from '../../schemas/inspection-template.schema';
import { UserRole } from '../../schemas/user.schema';
import { InspectionStatus } from '../../common/enums/inspection-status.enum';
import { InspectionItemType } from '../../common/enums/inspection-item-type.enum';
import { BookingStatus } from '../../common/enums/booking-status.enum';
import { InspectionTemplatesService } from '../inspection-templates/inspection-templates.service';
import { ReportsService } from '../reports/reports.service';
import { UsersService } from '../users/users.service';
import { VehiclesService } from '../vehicles/vehicles.service';
import { InspectionScoringService } from './inspection-scoring.service';
import { SaveInspectionResponseDto } from './dto/save-inspection-response.dto';
import { AdminListInspectionsQueryDto } from './dto/admin-list-inspections-query.dto';

// Day boundaries computed in UTC so they line up with how Mongo stores
// timestamps — mirrors admin.service.ts's own startOfDayUTC, kept local
// here rather than shared since no common date-util module exists yet.
function startOfDayUTC(d: Date): Date {
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  );
}
function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * 24 * 60 * 60 * 1000);
}

// The only booking statuses an inspection can ever be relevant for — a
// PENDING booking has no inspector yet, CANCELLED never gets inspected.
const INSPECTION_RELEVANT_STATUSES = [
  BookingStatus.ASSIGNED,
  BookingStatus.IN_PROGRESS,
  BookingStatus.REVIEW,
  BookingStatus.COMPLETED,
];

export interface AdminInspectionListEntry {
  booking: BookingDocument;
  inspection: {
    id: unknown;
    status: InspectionStatus;
    startedAt?: Date;
    completedAt?: Date;
    overallScore: number | null;
    rating: string | null;
    verdict: string | null;
  } | null;
}

export interface PaginatedAdminInspections {
  data: AdminInspectionListEntry[];
  total: number;
  page: number;
  limit: number;
}

export interface AdminInspectionsAnalytics {
  notStarted: number;
  inProgress: number;
  pendingReview: number;
  submittedToday: number;
}

interface Caller {
  userId: string;
  role: UserRole;
}

interface MissingItem {
  sectionId: string;
  itemId: string;
  label: string;
  reason: string;
}

const READY_FOR_INSPECTION_STATUSES = [
  BookingStatus.ASSIGNED,
  BookingStatus.IN_PROGRESS,
];

@Injectable()
export class InspectionsService {
  private readonly logger = new Logger(InspectionsService.name);

  constructor(
    @InjectModel(Inspection.name)
    private readonly inspectionModel: Model<InspectionDocument>,
    @InjectModel(Booking.name)
    private readonly bookingModel: Model<BookingDocument>,
    private readonly templatesService: InspectionTemplatesService,
    private readonly scoringService: InspectionScoringService,
    private readonly reportsService: ReportsService,
    private readonly usersService: UsersService,
    private readonly vehiclesService: VehiclesService,
  ) {}

  async startInspection(
    inspectorId: string,
    bookingId: string,
  ): Promise<InspectionDocument> {
    const booking = await this.bookingModel.findById(bookingId).exec();
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }
    if (String(booking.inspector) !== inspectorId) {
      throw new ForbiddenException('You are not assigned to this booking');
    }

    // Idempotent — resuming an already-started inspection isn't an error,
    // the mobile PWA may call this again after a dropped connection.
    const existing = await this.inspectionModel
      .findOne({ booking: bookingId })
      .exec();
    if (existing) return existing;

    if (!READY_FOR_INSPECTION_STATUSES.includes(booking.status)) {
      throw new BadRequestException(
        `Booking is not ready for inspection (status: ${booking.status})`,
      );
    }

    const template = await this.templatesService.getForBooking(bookingId);

    const inspection = await this.inspectionModel.create({
      booking: booking._id,
      inspector: inspectorId,
      vehicle: booking.vehicle,
      template: template._id,
      templateVersion: template.version,
      structure: template.structure,
      status: InspectionStatus.IN_PROGRESS,
      startedAt: new Date(),
    });

    if (booking.status === BookingStatus.ASSIGNED) {
      booking.status = BookingStatus.IN_PROGRESS;
      await booking.save();
    }

    return inspection;
  }

  async getById(
    caller: Caller,
    inspectionId: string,
  ): Promise<InspectionDocument> {
    const inspection = await this.inspectionModel.findById(inspectionId).exec();
    if (!inspection) {
      throw new NotFoundException('Inspection not found');
    }
    this.assertCanAccess(caller, inspection);
    return inspection;
  }

  async getByBooking(
    caller: Caller,
    bookingId: string,
  ): Promise<InspectionDocument> {
    const inspection = await this.inspectionModel
      .findOne({ booking: bookingId })
      .exec();
    if (!inspection) {
      throw new NotFoundException('No inspection exists for this booking yet');
    }
    this.assertCanAccess(caller, inspection);
    return inspection;
  }

  async saveResponses(
    caller: Caller,
    inspectionId: string,
    responses: SaveInspectionResponseDto[],
  ): Promise<InspectionDocument> {
    const inspection = await this.getById(caller, inspectionId);
    if (inspection.status !== InspectionStatus.IN_PROGRESS) {
      throw new BadRequestException(
        `Cannot edit an inspection with status "${inspection.status}"`,
      );
    }

    for (const dto of responses) {
      const { section, item } = this.findItem(
        inspection.structure.sections,
        dto.sectionId,
        dto.itemId,
      );
      this.validateResponseShape(section, item, dto);

      const existingIndex = inspection.responses.findIndex(
        (r) => r.sectionId === dto.sectionId && r.itemId === dto.itemId,
      );
      const merged = {
        sectionId: dto.sectionId,
        itemId: dto.itemId,
        status: dto.status ?? inspection.responses[existingIndex]?.status,
        numberValue:
          dto.numberValue ?? inspection.responses[existingIndex]?.numberValue,
        textValue:
          dto.textValue ?? inspection.responses[existingIndex]?.textValue,
        subItemValues:
          dto.subItemValues ??
          inspection.responses[existingIndex]?.subItemValues ??
          {},
        photoKeys:
          dto.photoKeys ?? inspection.responses[existingIndex]?.photoKeys ?? [],
        note: dto.note ?? inspection.responses[existingIndex]?.note,
        checkedAt: new Date(),
      };

      if (existingIndex >= 0) {
        inspection.responses[existingIndex] = merged;
      } else {
        inspection.responses.push(merged);
      }
    }

    inspection.markModified('responses');
    await inspection.save();
    return inspection;
  }

  async submit(
    caller: Caller,
    inspectionId: string,
  ): Promise<InspectionDocument> {
    const inspection = await this.getById(caller, inspectionId);
    if (inspection.status !== InspectionStatus.IN_PROGRESS) {
      throw new BadRequestException(
        `Cannot submit an inspection with status "${inspection.status}"`,
      );
    }

    const missing = this.validateCompleteness(
      inspection.structure,
      inspection.responses,
    );
    if (missing.length > 0) {
      // The global HttpExceptionFilter only ever forwards `message` (string
      // or string[]) from an exception response — any other custom field
      // gets silently dropped — so each missing item has to be its own
      // message line rather than a structured `missing` array.
      throw new BadRequestException(
        missing.map(
          (m) => `${m.sectionId}/${m.itemId} (${m.label}): ${m.reason}`,
        ),
      );
    }

    inspection.scoring = this.scoringService.score(
      inspection.structure,
      inspection.responses,
    );
    inspection.status = InspectionStatus.COMPLETED;
    inspection.completedAt = new Date();
    await inspection.save();

    const booking = await this.bookingModel.findById(inspection.booking).exec();
    if (booking) {
      booking.status = BookingStatus.REVIEW;
      await booking.save();
    }

    // The inspection itself is already scored and saved at this point —
    // a failure queueing the PDF shouldn't fail the inspector's successful
    // submission. Worst case, nothing has a report yet and a later manual
    // "generate" call (or a fixed queue) picks it up.
    try {
      await this.reportsService.requestGeneration(String(inspection._id));
    } catch (err) {
      this.logger.error(
        `Could not queue report generation for inspection ${inspection._id}: ${(err as Error).message}`,
      );
    }

    return inspection;
  }

  // The inspector's personal worklist: everything currently assigned to
  // them that hasn't reached a terminal booking state, annotated with
  // whatever inspection progress exists so far (none, in progress, done).
  async getQueueForInspector(inspectorId: string) {
    const bookings = await this.bookingModel
      .find({
        inspector: inspectorId,
        status: {
          $in: [
            BookingStatus.ASSIGNED,
            BookingStatus.IN_PROGRESS,
            BookingStatus.REVIEW,
          ],
        },
      })
      .populate({
        path: 'vehicle',
        populate: [
          { path: 'brandId', select: 'name slug' },
          { path: 'modelId', select: 'name slug' },
        ],
      })
      .populate('cityId', 'name slug state')
      .sort({ scheduledDate: 1 })
      .exec();

    const bookingIds = bookings.map((b) => b._id);
    const inspections = await this.inspectionModel
      .find({ booking: { $in: bookingIds } })
      .select('booking status startedAt completedAt')
      .exec();
    const inspectionByBooking = new Map(
      inspections.map((i) => [String(i.booking), i]),
    );

    return bookings.map((booking) => {
      const inspection = inspectionByBooking.get(String(booking._id));
      return {
        booking,
        inspection: inspection
          ? {
              id: inspection._id,
              status: inspection.status,
              startedAt: inspection.startedAt,
              completedAt: inspection.completedAt,
            }
          : null,
      };
    });
  }

  // Admin-wide equivalent of getQueueForInspector above — every inspection-
  // relevant booking across every inspector, filterable and paginated,
  // rather than one inspector's own worklist.
  async adminList(
    query: AdminListInspectionsQueryDto,
  ): Promise<PaginatedAdminInspections> {
    const filter: Record<string, unknown> = {
      status: query.status ?? { $in: INSPECTION_RELEVANT_STATUSES },
    };
    if (query.inspectorId) filter.inspector = query.inspectorId;
    if (query.cityId) filter.cityId = query.cityId;
    if (query.serviceType) filter.serviceType = query.serviceType;

    if (query.search) {
      const pattern = new RegExp(this.escapeRegex(query.search), 'i');
      const [customerIds, vehicleIds] = await Promise.all([
        this.usersService.findIdsByNameOrPhone(pattern),
        this.vehiclesService.findIdsByRegistration(pattern),
      ]);
      filter.$or = [
        {
          bookingId: {
            $regex: `^${this.escapeRegex(query.search)}`,
            $options: 'i',
          },
        },
        { customer: { $in: customerIds } },
        { vehicle: { $in: vehicleIds } },
      ];
    }

    if (query.from || query.to) {
      const scheduledDate: Record<string, Date> = {};
      if (query.from) scheduledDate.$gte = new Date(`${query.from}T00:00:00`);
      if (query.to) scheduledDate.$lte = new Date(`${query.to}T23:59:59.999`);
      filter.scheduledDate = scheduledDate;
    }

    const [bookings, total] = await Promise.all([
      this.bookingModel
        .find(filter)
        .populate({
          path: 'vehicle',
          populate: [
            { path: 'brandId', select: 'name slug' },
            { path: 'modelId', select: 'name slug' },
          ],
        })
        .populate('cityId', 'name slug state')
        .populate('inspector', 'fullName email phone')
        .populate('customer', 'fullName email phone')
        .sort({ scheduledDate: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .exec(),
      this.bookingModel.countDocuments(filter).exec(),
    ]);

    const bookingIds = bookings.map((b) => b._id);
    const inspections = await this.inspectionModel
      .find({ booking: { $in: bookingIds } })
      .select('booking status startedAt completedAt scoring')
      .exec();
    const inspectionByBooking = new Map(
      inspections.map((i) => [String(i.booking), i]),
    );

    const data: AdminInspectionListEntry[] = bookings.map((booking) => {
      const inspection = inspectionByBooking.get(String(booking._id));
      return {
        booking,
        inspection: inspection
          ? {
              id: inspection._id,
              status: inspection.status,
              startedAt: inspection.startedAt,
              completedAt: inspection.completedAt,
              overallScore: inspection.scoring?.overallScore ?? null,
              rating: inspection.scoring?.rating ?? null,
              verdict: inspection.scoring?.verdict ?? null,
            }
          : null,
      };
    });

    return { data, total, page: query.page, limit: query.limit };
  }

  async adminAnalytics(): Promise<AdminInspectionsAnalytics> {
    const todayStart = startOfDayUTC(new Date());
    const todayEnd = addDays(todayStart, 1);

    const [notStarted, inProgress, pendingReview, submittedToday] =
      await Promise.all([
        this.bookingModel.countDocuments({ status: BookingStatus.ASSIGNED }),
        this.bookingModel.countDocuments({
          status: BookingStatus.IN_PROGRESS,
        }),
        this.bookingModel.countDocuments({ status: BookingStatus.REVIEW }),
        this.inspectionModel.countDocuments({
          completedAt: { $gte: todayStart, $lt: todayEnd },
        }),
      ]);

    return { notStarted, inProgress, pendingReview, submittedToday };
  }

  private escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private assertCanAccess(
    caller: Caller,
    inspection: InspectionDocument,
  ): void {
    if (
      caller.role === UserRole.INSPECTOR &&
      String(inspection.inspector) !== caller.userId
    ) {
      throw new ForbiddenException('Not your inspection');
    }
  }

  private findItem(
    sections: TemplateSection[],
    sectionId: string,
    itemId: string,
  ): { section: TemplateSection; item: TemplateItem } {
    const section = sections.find((s) => s.id === sectionId);
    const item = section?.items.find((i) => i.id === itemId);
    if (!section || !item) {
      throw new BadRequestException(
        `Unknown checklist item "${sectionId}/${itemId}" for this inspection's template`,
      );
    }
    return { section, item };
  }

  private validateResponseShape(
    _section: TemplateSection,
    item: TemplateItem,
    dto: SaveInspectionResponseDto,
  ): void {
    if (dto.status && !item.allowedStatuses.includes(dto.status)) {
      throw new BadRequestException(
        `"${dto.status}" is not a valid status for item "${item.id}" (allowed: ${item.allowedStatuses.join(', ')})`,
      );
    }
    if (
      dto.numberValue !== undefined &&
      item.type !== InspectionItemType.NUMBER_INPUT
    ) {
      throw new BadRequestException(
        `Item "${item.id}" does not accept a numberValue`,
      );
    }
    if (
      dto.textValue !== undefined &&
      item.type !== InspectionItemType.TEXT_AREA
    ) {
      throw new BadRequestException(
        `Item "${item.id}" does not accept a textValue`,
      );
    }
    if (dto.subItemValues) {
      if (item.type !== InspectionItemType.COMPOSITE) {
        throw new BadRequestException(
          `Item "${item.id}" does not accept subItemValues`,
        );
      }
      const validSubItemIds = new Set(item.subItems.map((s) => s.id));
      const unknown = Object.keys(dto.subItemValues).filter(
        (k) => !validSubItemIds.has(k),
      );
      if (unknown.length > 0) {
        throw new BadRequestException(
          `Unknown sub-item(s) [${unknown.join(', ')}] for item "${item.id}"`,
        );
      }
    }
  }

  private validateCompleteness(
    structure: { sections: TemplateSection[] },
    responses: Array<{
      itemId: string;
      status?: string;
      numberValue?: number;
      textValue?: string;
      subItemValues?: Record<string, string | number>;
      photoKeys: string[];
    }>,
  ): MissingItem[] {
    const responseByItemId = new Map(responses.map((r) => [r.itemId, r]));
    const missing: MissingItem[] = [];

    for (const section of structure.sections) {
      for (const item of section.items) {
        if (item.required === false) continue;
        const response = responseByItemId.get(item.id);

        const hasValue = this.hasValueForType(item, response);
        if (!hasValue) {
          missing.push({
            sectionId: section.id,
            itemId: item.id,
            label: item.label,
            reason: 'No value recorded',
          });
          continue;
        }

        if (
          item.photoRequired &&
          (response?.photoKeys.length ?? 0) < item.photoCountMin
        ) {
          missing.push({
            sectionId: section.id,
            itemId: item.id,
            label: item.label,
            reason: `Needs at least ${item.photoCountMin} photo(s), has ${response?.photoKeys.length ?? 0}`,
          });
        }
      }
    }
    return missing;
  }

  private hasValueForType(
    item: TemplateItem,
    response:
      | {
          status?: string;
          numberValue?: number;
          textValue?: string;
          subItemValues?: Record<string, string | number>;
          photoKeys?: string[];
        }
      | undefined,
  ): boolean {
    if (!response) return false;
    switch (item.type) {
      case InspectionItemType.STATUS_SELECT:
        return !!response.status;
      case InspectionItemType.NUMBER_INPUT:
        return response.numberValue !== undefined;
      case InspectionItemType.TEXT_AREA:
        return !!response.textValue;
      case InspectionItemType.COMPOSITE:
        return item.subItems.every(
          (sub) => response.subItemValues?.[sub.id] !== undefined,
        );
      case InspectionItemType.PHOTO:
        return (
          (response.photoKeys?.length ?? 0) >= Math.max(1, item.photoCountMin)
        );
      default:
        return false;
    }
  }
}
