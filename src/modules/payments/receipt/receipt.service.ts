import {
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, isValidObjectId } from 'mongoose';
import * as Handlebars from 'handlebars';
import puppeteer from 'puppeteer';
import Razorpay from 'razorpay';
import { Payment, PaymentDocument } from '../../../schemas/payment.schema';
import { Booking, BookingDocument } from '../../../schemas/booking.schema';
import { PaymentStatus } from '../../../common/enums/payment-status.enum';
import { ServiceType } from '../../../common/enums/service-type.enum';
import { RAZORPAY_CLIENT } from '../razorpay.provider';
import { RECEIPT_TEMPLATE } from './receipt.template';
import { RECEIPT_LOGO_SVG } from './receipt-logo';

const SERVICE_LABEL: Record<ServiceType, string> = {
  [ServiceType.USED_CAR]: 'Used Car Inspection',
  [ServiceType.PDI]: 'New Car PDI (Pre-Delivery Inspection)',
  [ServiceType.OBD]: 'OBD Diagnostics',
  [ServiceType.FLEET]: 'Fleet Inspection',
};

const STATUS: Record<
  PaymentStatus,
  { label: string; tone: string; note: string }
> = {
  [PaymentStatus.PAID]: {
    label: 'PAID',
    tone: 'good',
    note: 'We have received your payment in full.',
  },
  [PaymentStatus.REFUNDED]: {
    label: 'REFUNDED',
    tone: 'fair',
    note: 'This payment has been refunded to the original payment method.',
  },
  [PaymentStatus.PENDING]: {
    label: 'PAYMENT PENDING',
    tone: 'fair',
    note: 'Payment for this booking has not been completed yet.',
  },
  [PaymentStatus.FAILED]: {
    label: 'PAYMENT FAILED',
    tone: 'poor',
    note: 'The last payment attempt for this booking failed.',
  },
};

const inr = (n: number): string =>
  `Rs. ${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const dateLabel = (d: Date): string =>
  d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });

const dateTimeLabel = (d: Date): string =>
  d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });

export interface ReceiptFile {
  fileName: string;
  pdf: Buffer;
}

// Builds a branded "Payment Receipt" PDF for a booking on demand — never
// stored, so it always reflects the current payment status (e.g. after a
// refund).
@Injectable()
export class ReceiptService {
  private readonly logger = new Logger(ReceiptService.name);
  private readonly template = Handlebars.compile(RECEIPT_TEMPLATE);

  constructor(
    @Inject(RAZORPAY_CLIENT) private readonly razorpay: Razorpay,
    @InjectModel(Payment.name)
    private readonly paymentModel: Model<PaymentDocument>,
    @InjectModel(Booking.name)
    private readonly bookingModel: Model<BookingDocument>,
  ) {}

  // customerId given → the caller must own the booking (customer route);
  // omitted → admin route, already role-guarded.
  async generate(bookingId: string, customerId?: string): Promise<ReceiptFile> {
    if (!isValidObjectId(bookingId)) {
      throw new NotFoundException('Booking not found');
    }
    const booking = await this.bookingModel
      .findById(bookingId)
      .populate('customer', 'fullName phone email')
      .populate({
        path: 'vehicle',
        populate: [
          { path: 'brandId', select: 'name' },
          { path: 'modelId', select: 'name' },
        ],
      })
      .populate('cityId', 'name')
      .exec();
    if (!booking) throw new NotFoundException('Booking not found');

    const customer = booking.customer as unknown as {
      _id: unknown;
      fullName?: string;
      phone?: string;
      email?: string;
    };
    if (customerId && String(customer._id) !== customerId) {
      throw new ForbiddenException('Not your booking');
    }

    const payment = await this.paymentModel
      .findOne({ booking: booking._id })
      .sort({ updatedAt: -1 })
      .exec();
    if (!payment) {
      throw new NotFoundException(
        'No payment has been made for this booking yet',
      );
    }

    const vehicle = booking.vehicle as unknown as {
      brandId?: { name?: string };
      modelId?: { name?: string };
      year?: number;
      registrationNumber?: string;
    };
    const city = booking.cityId as unknown as { name?: string } | undefined;
    const status = STATUS[payment.status];
    const paidAt =
      (payment as unknown as { updatedAt?: Date }).updatedAt ?? new Date();
    const isPaidOrRefunded =
      payment.status === PaymentStatus.PAID ||
      payment.status === PaymentStatus.REFUNDED;

    const html = this.template({
      logoSvg: RECEIPT_LOGO_SVG,
      receiptNumber: `RCPT-${booking.bookingId}`,
      receiptDate: dateLabel(new Date()),
      statusLabel: status.label,
      statusTone: status.tone,
      statusNote: status.note,
      customerName: customer.fullName ?? '—',
      customerPhone: customer.phone ?? '',
      customerEmail: customer.email ?? '',
      address: booking.address,
      paymentId: payment.razorpayPaymentId ?? '—',
      orderId: payment.razorpayOrderId ?? '—',
      paymentMethod: isPaidOrRefunded
        ? await this.describeMethod(payment.razorpayPaymentId)
        : '—',
      paidOn: isPaidOrRefunded ? dateTimeLabel(paidAt) : '—',
      serviceLabel: SERVICE_LABEL[booking.serviceType],
      seaterLabel: booking.seatingCapacity
        ? `${booking.seatingCapacity} Seater`
        : '',
      vehicleTitle: [
        vehicle?.brandId?.name,
        vehicle?.modelId?.name,
        vehicle?.year,
      ]
        .filter(Boolean)
        .join(' '),
      registrationNumber: vehicle?.registrationNumber ?? '',
      scheduleLabel: `${dateLabel(booking.scheduledDate)}, ${booking.scheduledTimeSlot}`,
      cityName: city?.name ?? '',
      bookingNumber: booking.bookingId,
      basePrice: inr(booking.basePrice),
      discount: booking.discountAmount > 0 ? inr(booking.discountAmount) : '',
      couponCode: booking.couponCode ?? '',
      totalLabel:
        payment.status === PaymentStatus.PAID ||
        payment.status === PaymentStatus.REFUNDED
          ? 'Amount Paid'
          : 'Amount Due',
      total: inr(booking.amount),
    });

    return {
      fileName: `Receipt-${booking.bookingId}.pdf`,
      pdf: await this.renderPdf(html),
    };
  }

  // "UPI (name@okhdfc)", "Card •••• 4242", "Netbanking (HDFC)"... Best
  // effort: the receipt still renders if Razorpay can't be reached.
  private async describeMethod(paymentId?: string): Promise<string> {
    if (!paymentId) return '—';
    try {
      const p = (await this.razorpay.payments.fetch(paymentId)) as unknown as {
        method?: string;
        vpa?: string;
        bank?: string;
        wallet?: string;
        card?: { last4?: string; network?: string };
      };
      switch (p.method) {
        case 'upi':
          return p.vpa ? `UPI (${p.vpa})` : 'UPI';
        case 'card':
          return `${p.card?.network ?? 'Card'} •••• ${p.card?.last4 ?? ''}`.trim();
        case 'netbanking':
          return p.bank ? `Netbanking (${p.bank})` : 'Netbanking';
        case 'wallet':
          return p.wallet ? `Wallet (${p.wallet})` : 'Wallet';
        default:
          return p.method ? p.method.toUpperCase() : 'Online';
      }
    } catch (err) {
      this.logger.warn(`Couldn't fetch payment method: ${String(err)}`);
      return 'Online (Razorpay)';
    }
  }

  private async renderPdf(html: string): Promise<Buffer> {
    // Container Chromium can't use its sandbox or the tiny default /dev/shm.
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });
    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'load' });
      return Buffer.from(
        await page.pdf({
          format: 'A4',
          printBackground: true,
          margin: { top: '36px', bottom: '36px', left: '36px', right: '36px' },
        }),
      );
    } finally {
      await browser.close();
    }
  }
}
