import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Payment, PaymentSchema } from '../../schemas/payment.schema';
import { BookingsModule } from '../bookings/bookings.module';
import { BookingModelModule } from '../bookings/booking-model.module';
import { UsersModule } from '../users/users.module';
import { PaymentsController } from './payments.controller';
import { AdminPaymentsController } from './admin-payments.controller';
import { PaymentsService } from './payments.service';
import { razorpayClientProvider } from './razorpay.provider';
import { ReceiptService } from './receipt/receipt.service';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Payment.name, schema: PaymentSchema }]),
    BookingsModule,
    BookingModelModule,
    UsersModule,
  ],
  controllers: [PaymentsController, AdminPaymentsController],
  providers: [PaymentsService, ReceiptService, razorpayClientProvider],
  exports: [PaymentsService],
})
export class PaymentsModule {}
