import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { Model } from 'mongoose';
import * as crypto from 'crypto';
import Razorpay from 'razorpay';
import { RAZORPAY_CLIENT } from './razorpay.provider';
import { Payment, PaymentDocument } from '../../schemas/payment.schema';
import { Booking, BookingDocument } from '../../schemas/booking.schema';
import { PaymentStatus } from '../../common/enums/payment-status.enum';
import { BookingsService } from '../bookings/bookings.service';
import { UsersService } from '../users/users.service';
import { AdminListPaymentsQueryDto } from './dto/admin-list-payments-query.dto';

export interface VerifyPaymentData {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export interface PaginatedPayments {
  data: PaymentDocument[];
  total: number;
  page: number;
  limit: number;
}

export interface PaymentsAnalytics {
  collected: { count: number; amount: number };
  pending: { count: number; amount: number };
  failed: { count: number; amount: number };
  refunded: { count: number; amount: number };
}

@Injectable()
export class PaymentsService {
  constructor(
    @Inject(RAZORPAY_CLIENT) private readonly razorpayClient: Razorpay,
    @InjectModel(Payment.name)
    private readonly paymentModel: Model<PaymentDocument>,
    @InjectModel(Booking.name)
    private readonly bookingModel: Model<BookingDocument>,
    private readonly configService: ConfigService,
    private readonly bookingsService: BookingsService,
    private readonly usersService: UsersService,
  ) {}

  getClient(): Razorpay {
    return this.razorpayClient;
  }

  async createOrder(userId: string, bookingId: string) {
    const booking = await this.bookingsService.findOwned(userId, bookingId);
    if (booking.paymentStatus === PaymentStatus.PAID) {
      throw new BadRequestException('This booking is already paid for');
    }

    // Razorpay orders are denominated in paise (smallest INR unit).
    const amountPaise = Math.round(booking.amount * 100);
    let order: { id: string };
    try {
      order = await this.razorpayClient.orders.create({
        amount: amountPaise,
        currency: 'INR',
        receipt: booking.bookingId,
        notes: { bookingId: String(booking._id) },
      });
    } catch (err) {
      // The SDK throws a plain object (not an Error) on an API-level
      // failure — most commonly RAZORPAY_KEY_ID/SECRET still being unset
      // or wrong, which otherwise surfaces as an opaque 500.
      const description =
        err && typeof err === 'object' && 'error' in err
          ? (err as { error?: { description?: string } }).error?.description
          : undefined;
      throw new BadRequestException(
        description ??
          'Could not reach Razorpay — check RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET in .env',
      );
    }

    // One payment attempt per booking — re-opening checkout on the same
    // booking replaces the previous pending order rather than piling up
    // duplicate Payment docs.
    await this.paymentModel.findOneAndUpdate(
      { booking: booking._id },
      {
        booking: booking._id,
        customer: booking.customer,
        amount: booking.amount,
        currency: 'INR',
        status: PaymentStatus.PENDING,
        razorpayOrderId: order.id,
      },
      { upsert: true },
    );

    return {
      orderId: order.id,
      amount: amountPaise,
      currency: 'INR',
      keyId: this.configService.get<string>('RAZORPAY_KEY_ID'),
    };
  }

  async verifyPayment(
    userId: string,
    bookingId: string,
    data: VerifyPaymentData,
  ) {
    const booking = await this.bookingsService.findOwned(userId, bookingId);

    const payment = await this.paymentModel.findOne({
      booking: booking._id,
      razorpayOrderId: data.razorpayOrderId,
    });
    if (!payment) {
      throw new NotFoundException(
        'No matching payment order found for this booking',
      );
    }

    const keySecret =
      this.configService.get<string>('RAZORPAY_KEY_SECRET') ?? '';
    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${data.razorpayOrderId}|${data.razorpayPaymentId}`)
      .digest('hex');

    if (expectedSignature !== data.razorpaySignature) {
      payment.status = PaymentStatus.FAILED;
      await payment.save();
      throw new BadRequestException('Payment verification failed');
    }

    payment.status = PaymentStatus.PAID;
    payment.razorpayPaymentId = data.razorpayPaymentId;
    payment.razorpaySignature = data.razorpaySignature;
    await payment.save();

    await this.bookingsService.markPaid(userId, bookingId);

    return { success: true };
  }

  async adminList(
    query: AdminListPaymentsQueryDto,
  ): Promise<PaginatedPayments> {
    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = query.status;

    if (query.search) {
      const pattern = new RegExp(this.escapeRegex(query.search), 'i');
      const [customerIds, bookingIds] = await Promise.all([
        this.usersService.findIdsByNameOrPhone(pattern),
        this.bookingModel
          .find({
            bookingId: {
              $regex: `^${this.escapeRegex(query.search)}`,
              $options: 'i',
            },
          })
          .distinct('_id'),
      ]);
      filter.$or = [
        { customer: { $in: customerIds } },
        { booking: { $in: bookingIds } },
      ];
    }

    if (query.from || query.to) {
      const createdAt: Record<string, Date> = {};
      if (query.from) createdAt.$gte = new Date(`${query.from}T00:00:00`);
      if (query.to) createdAt.$lte = new Date(`${query.to}T23:59:59.999`);
      filter.createdAt = createdAt;
    }

    const [data, total] = await Promise.all([
      this.paymentModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .populate(
          'booking',
          'bookingId serviceType scheduledDate scheduledTimeSlot',
        )
        .populate('customer', 'fullName phone email')
        .exec(),
      this.paymentModel.countDocuments(filter).exec(),
    ]);

    return { data, total, page: query.page, limit: query.limit };
  }

  async adminAnalytics(): Promise<PaymentsAnalytics> {
    const rows = await this.paymentModel.aggregate<{
      _id: PaymentStatus;
      count: number;
      amount: number;
    }>([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          amount: { $sum: '$amount' },
        },
      },
    ]);

    const byStatus: Record<PaymentStatus, { count: number; amount: number }> = {
      [PaymentStatus.PAID]: { count: 0, amount: 0 },
      [PaymentStatus.PENDING]: { count: 0, amount: 0 },
      [PaymentStatus.FAILED]: { count: 0, amount: 0 },
      [PaymentStatus.REFUNDED]: { count: 0, amount: 0 },
    };
    for (const row of rows) {
      if (row._id in byStatus) {
        byStatus[row._id] = { count: row.count, amount: row.amount };
      }
    }

    return {
      collected: byStatus[PaymentStatus.PAID],
      pending: byStatus[PaymentStatus.PENDING],
      failed: byStatus[PaymentStatus.FAILED],
      refunded: byStatus[PaymentStatus.REFUNDED],
    };
  }

  private escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}
