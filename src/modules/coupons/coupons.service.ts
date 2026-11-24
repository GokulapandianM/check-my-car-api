import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Coupon, CouponDocument } from '../../schemas/coupon.schema';
import {
  CouponUsage,
  CouponUsageDocument,
} from '../../schemas/coupon-usage.schema';
import { Booking, BookingDocument } from '../../schemas/booking.schema';
import { DiscountType } from '../../common/enums/discount-type.enum';
import { CreateCouponDto } from './dto/create-coupon.dto';
import { UpdateCouponDto } from './dto/update-coupon.dto';
import { ValidateCouponDto } from './dto/validate-coupon.dto';
import { ListCouponsQueryDto } from './dto/list-coupons-query.dto';
import { ValidateCouponResult } from './interfaces/validate-coupon-result.interface';

export interface PaginatedCoupons {
  data: CouponDocument[];
  total: number;
  page: number;
  limit: number;
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

@Injectable()
export class CouponsService {
  constructor(
    @InjectModel(Coupon.name)
    private readonly couponModel: Model<CouponDocument>,
    @InjectModel(CouponUsage.name)
    private readonly couponUsageModel: Model<CouponUsageDocument>,
    @InjectModel(Booking.name)
    private readonly bookingModel: Model<BookingDocument>,
  ) {}

  // Read-only dry-run — actual usage is only recorded by recordUsage(),
  // called at real booking creation (Phase 3G), not here. A user can
  // validate a code and abandon checkout without it counting as a use.
  async validate(
    userId: string,
    dto: ValidateCouponDto,
  ): Promise<ValidateCouponResult> {
    const notValid = (message: string): ValidateCouponResult => ({
      valid: false,
      discountAmount: 0,
      finalAmount: dto.orderAmount,
      message,
    });

    const coupon = await this.couponModel
      .findOne({ code: dto.code.toUpperCase() })
      .exec();
    if (!coupon) {
      return notValid('Invalid coupon code');
    }
    if (!coupon.isActive) {
      return notValid('This coupon is no longer active');
    }
    const now = new Date();
    if (now < coupon.validFrom || now > coupon.validUntil) {
      return notValid('This coupon has expired or is not yet valid');
    }
    if (
      coupon.usageLimit !== undefined &&
      coupon.currentUsage >= coupon.usageLimit
    ) {
      return notValid('This coupon has reached its usage limit');
    }
    if (coupon.usagePerUser !== undefined) {
      const userUsageCount = await this.couponUsageModel
        .countDocuments({ couponId: coupon._id, userId })
        .exec();
      if (userUsageCount >= coupon.usagePerUser) {
        return notValid(
          'You have already used this coupon the maximum number of times',
        );
      }
    }
    if (dto.orderAmount < coupon.minOrderAmount) {
      return notValid(
        `Minimum order amount of ₹${coupon.minOrderAmount} required`,
      );
    }
    if (
      coupon.applicableServices.length > 0 &&
      !coupon.applicableServices.includes(dto.serviceType)
    ) {
      return notValid('This coupon is not applicable to this service');
    }
    if (coupon.applicableCities.length > 0) {
      const applicable =
        dto.cityId &&
        coupon.applicableCities.some((c) => String(c) === dto.cityId);
      if (!applicable) {
        return notValid('This coupon is not applicable in this city');
      }
    }
    if (coupon.isFirstTimeOnly) {
      const priorBookings = await this.bookingModel
        .countDocuments({ customer: userId })
        .exec();
      if (priorBookings > 0) {
        return notValid('This coupon is only valid for first-time customers');
      }
    }

    let discountAmount =
      coupon.discountType === DiscountType.PERCENTAGE
        ? (dto.orderAmount * coupon.discountValue) / 100
        : coupon.discountValue;
    if (coupon.maxDiscountAmount !== undefined) {
      discountAmount = Math.min(discountAmount, coupon.maxDiscountAmount);
    }
    discountAmount = round2(Math.min(discountAmount, dto.orderAmount));

    return {
      valid: true,
      discountAmount,
      finalAmount: round2(dto.orderAmount - discountAmount),
      message: 'Coupon applied successfully',
    };
  }

  async listAvailableForUser(userId: string): Promise<Coupon[]> {
    const now = new Date();
    const candidates = await this.couponModel
      .find({
        isActive: true,
        validFrom: { $lte: now },
        validUntil: { $gte: now },
      })
      .lean()
      .exec();

    const priorBookings = await this.bookingModel
      .countDocuments({ customer: userId })
      .exec();
    const isFirstTimeUser = priorBookings === 0;

    const results: Coupon[] = [];
    for (const coupon of candidates) {
      if (
        coupon.usageLimit !== undefined &&
        coupon.currentUsage >= coupon.usageLimit
      ) {
        continue;
      }
      if (coupon.isFirstTimeOnly && !isFirstTimeUser) {
        continue;
      }
      if (coupon.usagePerUser !== undefined) {
        const userUsage = await this.couponUsageModel
          .countDocuments({ couponId: coupon._id, userId })
          .exec();
        if (userUsage >= coupon.usagePerUser) {
          continue;
        }
      }
      results.push(coupon);
    }
    return results;
  }

  // Not wired to any endpoint yet — called by the Bookings module once
  // real booking creation exists (Phase 3G) to actually record a use,
  // as distinct from validate()'s dry-run check above.
  async recordUsage(
    couponId: string,
    userId: string,
    bookingId: string,
    discountAmount: number,
  ): Promise<void> {
    await this.couponUsageModel.create({
      couponId,
      userId,
      bookingId,
      discountAmount,
      usedAt: new Date(),
    });
    await this.couponModel
      .findByIdAndUpdate(couponId, { $inc: { currentUsage: 1 } })
      .exec();
  }

  async findByCode(code: string): Promise<CouponDocument | null> {
    return this.couponModel.findOne({ code: code.toUpperCase() }).exec();
  }

  async adminCreate(
    dto: CreateCouponDto,
    adminUserId: string,
  ): Promise<CouponDocument> {
    const code = dto.code.toUpperCase();
    const existing = await this.couponModel.findOne({ code }).exec();
    if (existing) {
      throw new ConflictException('A coupon with this code already exists');
    }
    const coupon = new this.couponModel({
      ...dto,
      code,
      validFrom: new Date(dto.validFrom),
      validUntil: new Date(dto.validUntil),
      createdBy: adminUserId,
    });
    return coupon.save();
  }

  async adminList(query: ListCouponsQueryDto): Promise<PaginatedCoupons> {
    const filter: Record<string, unknown> = {};
    if (query.isActive !== undefined) filter.isActive = query.isActive;

    const page = query.page;
    const limit = query.limit;
    const [data, total] = await Promise.all([
      this.couponModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.couponModel.countDocuments(filter).exec(),
    ]);
    return { data, total, page, limit };
  }

  async adminUpdate(id: string, dto: UpdateCouponDto): Promise<CouponDocument> {
    const { validFrom, validUntil, code, ...rest } = dto;
    const update: Record<string, unknown> = { ...rest };
    if (code) update.code = code.toUpperCase();
    if (validFrom) update.validFrom = new Date(validFrom);
    if (validUntil) update.validUntil = new Date(validUntil);

    const coupon = await this.couponModel
      .findByIdAndUpdate(id, update, { new: true })
      .exec();
    if (!coupon) {
      throw new NotFoundException('Coupon not found');
    }
    return coupon;
  }

  async adminDelete(id: string): Promise<void> {
    const result = await this.couponModel.findByIdAndDelete(id).exec();
    if (!result) {
      throw new NotFoundException('Coupon not found');
    }
  }

  async adminGetUsage(id: string): Promise<CouponUsageDocument[]> {
    const coupon = await this.couponModel.findById(id).exec();
    if (!coupon) {
      throw new NotFoundException('Coupon not found');
    }
    return this.couponUsageModel
      .find({ couponId: id })
      .populate('userId', 'fullName email')
      .sort({ usedAt: -1 })
      .exec();
  }
}
