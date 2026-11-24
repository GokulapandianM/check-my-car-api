import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Booking, BookingSchema } from '../../schemas/booking.schema';

// Leaf module: just the Mongoose feature registration for Booking, with no
// service/controller. Cities/Vehicles/Coupons/Users/Slots only ever needed
// the model, not BookingsService — importing BookingsModule for that was
// what made it impossible for BookingsModule to import any of them back.
// Same fix as Phase 3A's TokenOtpModule extraction for the Auth<->Users
// cycle.
@Module({
  imports: [
    MongooseModule.forFeature([{ name: Booking.name, schema: BookingSchema }]),
  ],
  exports: [MongooseModule],
})
export class BookingModelModule {}
