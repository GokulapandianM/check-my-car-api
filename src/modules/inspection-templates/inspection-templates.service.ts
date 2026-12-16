import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  InspectionTemplate,
  InspectionTemplateDocument,
} from '../../schemas/inspection-template.schema';
import { Booking, BookingDocument } from '../../schemas/booking.schema';
import { ServiceType } from '../../common/enums/service-type.enum';
import { BrandCategory } from '../../common/enums/brand-category.enum';
import { VehicleBodyCategory } from '../../common/enums/vehicle-body-category.enum';
import { TemplateVehicleCategory } from '../../common/enums/template-vehicle-category.enum';
import { InspectionItemType } from '../../common/enums/inspection-item-type.enum';
import {
  CreateInspectionTemplateDto,
  TemplateSectionDto,
} from './dto/create-inspection-template.dto';
import { UpdateInspectionTemplateDto } from './dto/update-inspection-template.dto';
import { AdminListInspectionTemplatesQueryDto } from './dto/admin-list-inspection-templates-query.dto';

export interface PaginatedTemplates {
  data: InspectionTemplateDocument[];
  total: number;
  page: number;
  limit: number;
}

// Vehicle body style -> template category. muv/coupe/convertible have no
// dedicated template, so they fall through to the ALL default rather
// than guessing a closer match.
const BODY_CATEGORY_MAP: Partial<
  Record<VehicleBodyCategory, TemplateVehicleCategory>
> = {
  [VehicleBodyCategory.HATCHBACK]: TemplateVehicleCategory.HATCHBACK,
  [VehicleBodyCategory.SEDAN]: TemplateVehicleCategory.SEDAN,
  [VehicleBodyCategory.SUV]: TemplateVehicleCategory.SUV,
};

// Photo-only items (e.g. the cover photo) aren't inspection checks, so they
// don't count towards a template's advertised number of points.
function checkCount(items: { type: InspectionItemType }[]): number {
  return items.filter((i) => i.type !== InspectionItemType.PHOTO).length;
}

function totalItemsIn(sections: TemplateSectionDto[]): number {
  return sections.reduce((sum, s) => sum + checkCount(s.items), 0);
}

@Injectable()
export class InspectionTemplatesService {
  constructor(
    @InjectModel(InspectionTemplate.name)
    private readonly templateModel: Model<InspectionTemplateDocument>,
    @InjectModel(Booking.name)
    private readonly bookingModel: Model<BookingDocument>,
  ) {}

  async adminCreate(
    dto: CreateInspectionTemplateDto,
    createdBy: string,
  ): Promise<InspectionTemplateDocument> {
    const existing = await this.templateModel
      .findOne({ slug: dto.slug })
      .exec();
    if (existing) {
      throw new ConflictException('A template with this slug already exists');
    }

    const vehicleCategory = dto.vehicleCategory ?? TemplateVehicleCategory.ALL;
    if (dto.isDefault) {
      await this.clearExistingDefault(dto.serviceType, vehicleCategory);
    }

    const sectionsWithCounts = dto.structure.sections.map((section) => ({
      ...section,
      totalItems: checkCount(section.items),
    }));

    return this.templateModel.create({
      ...dto,
      vehicleCategory,
      isDefault: dto.isDefault ?? false,
      isActive: dto.isActive ?? true,
      structure: { sections: sectionsWithCounts },
      totalPoints: totalItemsIn(dto.structure.sections),
      createdBy,
    });
  }

  async adminList(
    query: AdminListInspectionTemplatesQueryDto,
  ): Promise<PaginatedTemplates> {
    const filter: Record<string, unknown> = {};
    if (query.serviceType) filter.serviceType = query.serviceType;
    if (query.vehicleCategory) filter.vehicleCategory = query.vehicleCategory;
    if (query.isActive !== undefined) filter.isActive = query.isActive;
    if (query.search) {
      filter.name = { $regex: query.search, $options: 'i' };
    }

    const [data, total] = await Promise.all([
      this.templateModel
        .find(filter)
        .select('-structure')
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .exec(),
      this.templateModel.countDocuments(filter).exec(),
    ]);

    return { data, total, page: query.page, limit: query.limit };
  }

  async adminGetById(id: string): Promise<InspectionTemplateDocument> {
    const template = await this.templateModel.findById(id).exec();
    if (!template) {
      throw new NotFoundException('Template not found');
    }
    return template;
  }

  async adminUpdate(
    id: string,
    dto: UpdateInspectionTemplateDto,
  ): Promise<InspectionTemplateDocument> {
    const template = await this.adminGetById(id);

    if (dto.slug && dto.slug !== template.slug) {
      const existing = await this.templateModel
        .findOne({ slug: dto.slug, _id: { $ne: id } })
        .exec();
      if (existing) {
        throw new ConflictException('A template with this slug already exists');
      }
    }

    const nextServiceType = dto.serviceType ?? template.serviceType;
    const nextVehicleCategory = dto.vehicleCategory ?? template.vehicleCategory;
    if (dto.isDefault && !template.isDefault) {
      await this.clearExistingDefault(nextServiceType, nextVehicleCategory);
    }

    Object.assign(template, {
      ...dto,
      ...(dto.structure && {
        structure: {
          sections: dto.structure.sections.map((section) => ({
            ...section,
            totalItems: checkCount(section.items),
          })),
        },
        totalPoints: totalItemsIn(dto.structure.sections),
      }),
    });
    await template.save();
    return template;
  }

  // Soft delete only — a template that's already attached to past
  // inspections (Phase 3) must stay readable for those historical
  // records, it just stops being offered for new bookings.
  async adminSoftDelete(id: string): Promise<InspectionTemplateDocument> {
    const template = await this.adminGetById(id);
    template.isActive = false;
    template.isDefault = false;
    await template.save();
    return template;
  }

  async adminDuplicate(id: string): Promise<InspectionTemplateDocument> {
    const source = await this.adminGetById(id);
    const nextVersion = source.version + 1;
    const baseSlug = source.slug.replace(/-v\d+$/, '');

    return this.templateModel.create({
      name: `${source.name} (v${nextVersion})`,
      slug: `${baseSlug}-v${nextVersion}`,
      serviceType: source.serviceType,
      vehicleCategory: source.vehicleCategory,
      version: nextVersion,
      isActive: true,
      isDefault: false,
      totalPoints: source.totalPoints,
      structure: source.structure,
      createdBy: source.createdBy,
    });
  }

  // Resolves which template an inspector should use for a given booking:
  // the vehicle's brand tier decides "luxury", else its body style maps
  // to hatchback/sedan/suv, else falls back to the service type's
  // catch-all (vehicleCategory: 'all') template.
  async getForBooking(bookingId: string): Promise<InspectionTemplateDocument> {
    const booking = await this.bookingModel
      .findById(bookingId)
      .populate({
        path: 'vehicle',
        populate: [
          { path: 'brandId', select: 'category' },
          { path: 'modelId', select: 'category' },
        ],
      })
      .exec();
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    const vehicle = booking.vehicle as unknown as {
      brandId?: { category?: BrandCategory };
      modelId?: { category?: VehicleBodyCategory };
    };
    const brandCategory = vehicle?.brandId?.category;
    const bodyCategory = vehicle?.modelId?.category;

    const isLuxury =
      brandCategory === BrandCategory.LUXURY ||
      brandCategory === BrandCategory.PREMIUM;
    const resolvedCategory = isLuxury
      ? TemplateVehicleCategory.LUXURY
      : ((bodyCategory && BODY_CATEGORY_MAP[bodyCategory]) ??
        TemplateVehicleCategory.ALL);

    const exactMatch = await this.templateModel
      .findOne({
        serviceType: booking.serviceType,
        vehicleCategory: resolvedCategory,
        isActive: true,
        isDefault: true,
      })
      .exec();
    if (exactMatch) return exactMatch;

    if (resolvedCategory !== TemplateVehicleCategory.ALL) {
      const fallback = await this.templateModel
        .findOne({
          serviceType: booking.serviceType,
          vehicleCategory: TemplateVehicleCategory.ALL,
          isActive: true,
          isDefault: true,
        })
        .exec();
      if (fallback) return fallback;
    }

    throw new NotFoundException(
      `No active default inspection template configured for service type "${booking.serviceType}"`,
    );
  }

  private async clearExistingDefault(
    serviceType: ServiceType,
    vehicleCategory: TemplateVehicleCategory,
  ): Promise<void> {
    await this.templateModel
      .updateMany(
        { serviceType, vehicleCategory, isDefault: true },
        { isDefault: false },
      )
      .exec();
  }
}
