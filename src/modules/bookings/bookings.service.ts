import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Booking, BookingDocument } from '../../schemas/booking.schema';
import { UserRole } from '../../schemas/user.schema';
import { BookingStatus } from '../../common/enums/booking-status.enum';
import { PaymentStatus } from '../../common/enums/payment-status.enum';
import { CitiesService } from '../cities/cities.service';
import { VehiclesService } from '../vehicles/vehicles.service';
import { CouponsService } from '../coupons/coupons.service';
import { SlotsService } from '../slots/slots.service';
import { UsersService } from '../users/users.service';
import { BookingPricingService } from './booking-pricing.service';
import { BookingIdGeneratorService } from './booking-id-generator.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { RescheduleBookingDto } from './dto/reschedule-booking.dto';
import { CancelBookingDto } from './dto/cancel-booking.dto';
import { ListBookingsQueryDto } from './dto/list-bookings-query.dto';
import { AdminListBookingsQueryDto } from './dto/admin-list-bookings-query.dto';
import { AssignInspectorDto } from './dto/assign-inspector.dto';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto';
import {
  CANCELLATION_FEE_PERCENT,
  CANCELLATION_FREE_WINDOW_HOURS,
} from './config/pricing.config';

export interface PaginatedBookings {
  data: BookingDocument[];
  total: number;
  page: number;
  limit: number;
}

export interface BookingsAnalytics {
  totalBookings: number;
  totalRevenue: number;
  byStatus: Record<string, number>;
  byServiceType: Record<string, { count: number; revenue: number }>;
}

export interface BulkActionFailure {
  bookingId: string;
  message: string;
}

// Each booking in a bulk action is processed independently — one failure
// (terminal booking, missing inspector, etc.) shouldn't abort the rest,
// so the result reports per-booking outcomes rather than all-or-nothing.
export interface BulkActionResult {
  succeeded: string[];
  failed: BulkActionFailure[];
}

const POPULATE_VEHICLE = {
  path: 'vehicle',
  populate: [
    { path: 'brandId', select: 'name slug logoUrl' },
    { path: 'modelId', select: 'name slug category' },
  ],
};
const POPULATE_CITY = 'name slug state';
const POPULATE_INSPECTOR = 'fullName email phone';
const POPULATE_CUSTOMER = 'fullName email phone';

// No manual "PENDING" re-entry, and no moving backward except the special
// CANCELLED escape hatch — mirrors RolesGuard's rank-threshold pattern.
const STATUS_RANK: Record<BookingStatus, number> = {
  [BookingStatus.PENDING]: 0,
  [BookingStatus.CONFIRMED]: 1,
  [BookingStatus.ASSIGNED]: 2,
  [BookingStatus.IN_PROGRESS]: 3,
  [BookingStatus.REVIEW]: 4,
  [BookingStatus.COMPLETED]: 5,
  [BookingStatus.CANCELLED]: -1,
};

@Injectable()
export class BookingsService {
  constructor(
    @InjectModel(Booking.name)
    private readonly bookingModel: Model<BookingDocument>,
    private readonly citiesService: CitiesService,
    private readonly vehiclesService: VehiclesService,
    private readonly couponsService: CouponsService,
    private readonly slotsService: SlotsService,
    private readonly usersService: UsersService,
    private readonly pricingService: BookingPricingService,
    private readonly bookingIdGenerator: BookingIdGeneratorService,
  ) {}

  async create(
    userId: string,
    dto: CreateBookingDto,
  ): Promise<BookingDocument> {
    // Ownership check throws NotFound/Forbidden as appropriate.
    await this.vehiclesService.findOwned(userId, dto.vehicleId);

    const city = await this.citiesService.findById(dto.cityId);
    if (!city) {
      throw new NotFoundException('City not found');
    }
    if (!city.isActive || city.isComingSoon) {
      throw new BadRequestException('This city is not currently serviceable');
    }

    await this.slotsService.assertSlotAvailable(
      dto.cityId,
      dto.date,
      dto.timeSlot,
    );

    let discountAmount = 0;
    let appliedCouponCode: string | undefined;
    let couponId: string | undefined;
    if (dto.couponCode) {
      // Compute the discount against the pre-GST base price (the taxable
      // value a coupon discounts), not the final GST-inclusive amount.
      const provisional = this.pricingService.compute(
        dto.serviceType,
        city.basePriceMultiplier,
        0,
        dto.seatingCapacity,
      );
      const result = await this.couponsService.validate(userId, {
        code: dto.couponCode,
        orderAmount: provisional.basePrice,
        serviceType: dto.serviceType,
        cityId: dto.cityId,
      });
      if (!result.valid) {
        throw new BadRequestException(result.message);
      }
      discountAmount = result.discountAmount;
      appliedCouponCode = dto.couponCode.toUpperCase();
      const coupon = await this.couponsService.findByCode(dto.couponCode);
      couponId = coupon ? String(coupon._id) : undefined;
    }

    const pricing = this.pricingService.compute(
      dto.serviceType,
      city.basePriceMultiplier,
      discountAmount,
      dto.seatingCapacity,
    );

    const bookingId = await this.bookingIdGenerator.generate();

    const booking = new this.bookingModel({
      bookingId,
      customer: userId,
      vehicle: dto.vehicleId,
      serviceType: dto.serviceType,
      seatingCapacity: dto.seatingCapacity ?? null,
      status: BookingStatus.PENDING,
      scheduledDate: new Date(`${dto.date}T00:00:00`),
      scheduledTimeSlot: dto.timeSlot,
      address: dto.address,
      cityId: dto.cityId,
      basePrice: pricing.basePrice,
      discountAmount: pricing.discountAmount,
      gstAmount: pricing.gstAmount,
      amount: pricing.amount,
      couponCode: appliedCouponCode,
      notes: dto.notes,
    });
    const saved = await booking.save();

    if (couponId && discountAmount > 0) {
      await this.couponsService.recordUsage(
        couponId,
        userId,
        String(saved._id),
        discountAmount,
      );
    }
    await this.slotsService.invalidateCache(dto.cityId, dto.date);

    return this.findOwnedRaw(userId, String(saved._id), {
      populateVehicle: true,
      populateCity: true,
    });
  }

  async listForUser(
    userId: string,
    query: ListBookingsQueryDto,
  ): Promise<PaginatedBookings> {
    const filter: Record<string, unknown> = { customer: userId };
    if (query.status) filter.status = query.status;

    const [data, total] = await Promise.all([
      this.bookingModel
        .find(filter)
        .populate(POPULATE_VEHICLE)
        .populate('cityId', POPULATE_CITY)
        .populate('inspector', POPULATE_INSPECTOR)
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .exec(),
      this.bookingModel.countDocuments(filter).exec(),
    ]);
    return { data, total, page: query.page, limit: query.limit };
  }

  async findOwned(userId: string, bookingId: string): Promise<BookingDocument> {
    return this.findOwnedRaw(userId, bookingId, {
      populateVehicle: true,
      populateCity: true,
    });
  }

  async reschedule(
    userId: string,
    bookingId: string,
    dto: RescheduleBookingDto,
  ): Promise<BookingDocument> {
    const booking = await this.findOwnedRaw(userId, bookingId, {});
    this.assertNotTerminal(booking);

    const oldDate = booking.scheduledDate;
    const cityId = String(booking.cityId);

    await this.slotsService.assertSlotAvailable(cityId, dto.date, dto.timeSlot);

    booking.scheduledDate = new Date(`${dto.date}T00:00:00`);
    booking.scheduledTimeSlot = dto.timeSlot;
    booking.rescheduleCount += 1;
    await booking.save();

    const oldDateStr = this.formatDate(oldDate);
    await this.slotsService.invalidateCache(cityId, oldDateStr);
    await this.slotsService.invalidateCache(cityId, dto.date);

    return this.findOwnedRaw(userId, bookingId, {
      populateVehicle: true,
      populateCity: true,
    });
  }

  async cancel(
    userId: string,
    bookingId: string,
    dto: CancelBookingDto,
  ): Promise<BookingDocument> {
    const booking = await this.findOwnedRaw(userId, bookingId, {});
    this.assertNotTerminal(booking);

    this.applyCancellation(booking, dto.reason, userId);
    await booking.save();

    const cityId = String(booking.cityId);
    await this.slotsService.invalidateCache(
      cityId,
      this.formatDate(booking.scheduledDate),
    );

    return this.findOwnedRaw(userId, bookingId, {
      populateVehicle: true,
      populateCity: true,
    });
  }

  // Called by PaymentsService once a Razorpay payment's signature has
  // verified — flips the booking to paid and, if it was still sitting at
  // the default PENDING status, confirms it (payment is what turns a
  // tentative booking into a real one).
  async markPaid(userId: string, bookingId: string): Promise<BookingDocument> {
    const booking = await this.findOwnedRaw(userId, bookingId, {});
    booking.paymentStatus = PaymentStatus.PAID;
    if (booking.status === BookingStatus.PENDING) {
      booking.status = BookingStatus.CONFIRMED;
    }
    await booking.save();
    return booking;
  }

  // --- Admin ---

  async adminList(
    query: AdminListBookingsQueryDto,
  ): Promise<PaginatedBookings> {
    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = query.status;
    if (query.serviceType) filter.serviceType = query.serviceType;
    if (query.cityId) filter.cityId = query.cityId;
    if (query.inspectorId) filter.inspector = query.inspectorId;
    if (query.customerId) filter.customer = query.customerId;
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
      const range: Record<string, Date> = {};
      if (query.from) range.$gte = new Date(`${query.from}T00:00:00`);
      if (query.to) range.$lte = new Date(`${query.to}T23:59:59`);
      filter.scheduledDate = range;
    }

    const [data, total] = await Promise.all([
      this.bookingModel
        .find(filter)
        .populate(POPULATE_VEHICLE)
        .populate('cityId', POPULATE_CITY)
        .populate('customer', POPULATE_CUSTOMER)
        .populate('inspector', POPULATE_INSPECTOR)
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .exec(),
      this.bookingModel.countDocuments(filter).exec(),
    ]);
    return { data, total, page: query.page, limit: query.limit };
  }

  async adminGetById(bookingId: string): Promise<BookingDocument> {
    const booking = await this.bookingModel
      .findById(bookingId)
      .populate(POPULATE_VEHICLE)
      .populate('cityId', POPULATE_CITY)
      .populate('customer', POPULATE_CUSTOMER)
      .populate('inspector', POPULATE_INSPECTOR)
      .exec();
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }
    return booking;
  }

  async adminAssignInspector(
    bookingId: string,
    dto: AssignInspectorDto,
  ): Promise<BookingDocument> {
    const booking = await this.getRaw(bookingId);
    this.assertNotTerminal(booking);

    const inspector = await this.usersService.findById(dto.inspectorId);
    if (!inspector) {
      throw new NotFoundException('Inspector not found');
    }
    if (inspector.role !== UserRole.INSPECTOR) {
      throw new BadRequestException('Target user is not an inspector');
    }

    booking.inspector = new Types.ObjectId(String(inspector._id));
    if (
      booking.status === BookingStatus.PENDING ||
      booking.status === BookingStatus.CONFIRMED
    ) {
      booking.status = BookingStatus.ASSIGNED;
    }
    await booking.save();
    return this.adminGetById(bookingId);
  }

  async adminUpdateStatus(
    bookingId: string,
    dto: UpdateBookingStatusDto,
  ): Promise<BookingDocument> {
    const booking = await this.getRaw(bookingId);

    if (dto.status === BookingStatus.CANCELLED) {
      this.assertNotTerminal(booking);
      this.applyCancellation(booking, dto.adminNotes, undefined);
    } else {
      if (
        booking.status === BookingStatus.COMPLETED ||
        booking.status === BookingStatus.CANCELLED
      ) {
        throw new BadRequestException(
          `Cannot change status of a ${booking.status} booking`,
        );
      }
      if (STATUS_RANK[dto.status] < STATUS_RANK[booking.status]) {
        throw new BadRequestException(
          `Cannot move status backward from ${booking.status} to ${dto.status}`,
        );
      }
      booking.status = dto.status;
    }
    if (dto.adminNotes) {
      booking.adminNotes = dto.adminNotes;
    }
    await booking.save();
    return this.adminGetById(bookingId);
  }

  // Single editable note, not an append-only thread — adminNotes on the
  // schema is one string field, so each save replaces it rather than
  // accumulating a history.
  async adminUpdateNotes(
    bookingId: string,
    adminNotes: string,
  ): Promise<BookingDocument> {
    const booking = await this.getRaw(bookingId);
    booking.adminNotes = adminNotes;
    await booking.save();
    return this.adminGetById(bookingId);
  }

  async adminBulkAssignInspector(
    bookingIds: string[],
    inspectorId: string,
  ): Promise<BulkActionResult> {
    const succeeded: string[] = [];
    const failed: BulkActionFailure[] = [];
    for (const bookingId of bookingIds) {
      try {
        await this.adminAssignInspector(bookingId, { inspectorId });
        succeeded.push(bookingId);
      } catch (err) {
        failed.push({
          bookingId,
          message:
            err instanceof Error ? err.message : 'Failed to assign inspector',
        });
      }
    }
    return { succeeded, failed };
  }

  async adminBulkCancel(
    bookingIds: string[],
    reason: string | undefined,
  ): Promise<BulkActionResult> {
    const succeeded: string[] = [];
    const failed: BulkActionFailure[] = [];
    for (const bookingId of bookingIds) {
      try {
        await this.adminUpdateStatus(bookingId, {
          status: BookingStatus.CANCELLED,
          adminNotes: reason,
        });
        succeeded.push(bookingId);
      } catch (err) {
        failed.push({
          bookingId,
          message:
            err instanceof Error ? err.message : 'Failed to cancel booking',
        });
      }
    }
    return { succeeded, failed };
  }

  async analytics(): Promise<BookingsAnalytics> {
    const bookings = await this.bookingModel.find().exec();
    const byStatus: Record<string, number> = {};
    const byServiceType: Record<string, { count: number; revenue: number }> =
      {};
    let totalRevenue = 0;

    for (const booking of bookings) {
      byStatus[booking.status] = (byStatus[booking.status] ?? 0) + 1;
      const bucket = byServiceType[booking.serviceType] ?? {
        count: 0,
        revenue: 0,
      };
      bucket.count += 1;
      if (booking.paymentStatus === PaymentStatus.PAID) {
        bucket.revenue += booking.amount;
        totalRevenue += booking.amount;
      }
      byServiceType[booking.serviceType] = bucket;
    }

    return {
      totalBookings: bookings.length,
      totalRevenue,
      byStatus,
      byServiceType,
    };
  }

  // --- Internal helpers ---

  private applyCancellation(
    booking: BookingDocument,
    reason: string | undefined,
    cancelledByUserId: string | undefined,
  ): void {
    const hoursUntilSlot = this.hoursUntil(
      booking.scheduledDate,
      booking.scheduledTimeSlot,
    );
    const refundEligible = hoursUntilSlot >= CANCELLATION_FREE_WINDOW_HOURS;
    const refundAmount = refundEligible
      ? booking.amount
      : Math.round(
          booking.amount * (1 - CANCELLATION_FEE_PERCENT / 100) * 100,
        ) / 100;

    booking.status = BookingStatus.CANCELLED;
    booking.cancelledAt = new Date();
    booking.cancelledBy = cancelledByUserId
      ? new Types.ObjectId(cancelledByUserId)
      : null;
    booking.cancellationReason = reason;
    booking.refundEligible = refundEligible;
    booking.refundAmount = refundAmount;
    // No real payment gateway wired yet (Payments module is still a
    // placeholder) — this only records the computed refund outcome, it
    // doesn't call Razorpay. Only flip paid bookings; nothing to refund
    // on a booking that was never actually paid for.
    if (booking.paymentStatus === PaymentStatus.PAID) {
      booking.paymentStatus = PaymentStatus.REFUNDED;
    }
  }

  private assertNotTerminal(booking: BookingDocument): void {
    if (
      booking.status === BookingStatus.COMPLETED ||
      booking.status === BookingStatus.CANCELLED
    ) {
      throw new BadRequestException(
        `This booking is already ${booking.status} and can no longer be changed`,
      );
    }
  }

  private async getRaw(bookingId: string): Promise<BookingDocument> {
    const booking = await this.bookingModel.findById(bookingId).exec();
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }
    return booking;
  }

  private async findOwnedRaw(
    userId: string,
    bookingId: string,
    opts: { populateVehicle?: boolean; populateCity?: boolean },
  ): Promise<BookingDocument> {
    let query = this.bookingModel.findById(bookingId);
    if (opts.populateVehicle) {
      query = query.populate(POPULATE_VEHICLE);
    }
    if (opts.populateCity) {
      query = query.populate('cityId', POPULATE_CITY);
    }
    query = query.populate('inspector', POPULATE_INSPECTOR);
    const booking = await query.exec();
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }
    if (String(booking.customer) !== userId) {
      throw new ForbiddenException('You do not have access to this booking');
    }
    return booking;
  }

  private hoursUntil(scheduledDate: Date, timeSlot: string): number {
    const dateStr = this.formatDate(scheduledDate);
    const slotDateTime = new Date(`${dateStr}T${timeSlot}:00`);
    return (slotDateTime.getTime() - Date.now()) / (60 * 60 * 1000);
  }

  private formatDate(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}
