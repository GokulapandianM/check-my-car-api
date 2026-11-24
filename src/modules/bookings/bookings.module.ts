import { Module } from '@nestjs/common';
import { BookingModelModule } from './booking-model.module';
import { CitiesModule } from '../cities/cities.module';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { CouponsModule } from '../coupons/coupons.module';
import { SlotsModule } from '../slots/slots.module';
import { UsersModule } from '../users/users.module';
import { BookingsController } from './bookings.controller';
import { AdminBookingsController } from './admin-bookings.controller';
import { BookingsService } from './bookings.service';
import { BookingPricingService } from './booking-pricing.service';
import { BookingIdGeneratorService } from './booking-id-generator.service';

@Module({
  imports: [
    BookingModelModule,
    CitiesModule,
    VehiclesModule,
    CouponsModule,
    SlotsModule,
    UsersModule,
  ],
  controllers: [BookingsController, AdminBookingsController],
  providers: [
    BookingsService,
    BookingPricingService,
    BookingIdGeneratorService,
  ],
  exports: [BookingsService],
})
export class BookingsModule {}
