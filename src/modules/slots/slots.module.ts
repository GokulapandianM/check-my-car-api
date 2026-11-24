import { Module } from '@nestjs/common';
import { CitiesModule } from '../cities/cities.module';
import { BookingModelModule } from '../bookings/booking-model.module';
import { RedisModule } from '../../common/redis/redis.module';
import { SlotsService } from './slots.service';
import { SlotsController } from './slots.controller';

@Module({
  imports: [CitiesModule, BookingModelModule, RedisModule],
  controllers: [SlotsController],
  providers: [SlotsService],
  exports: [SlotsService],
})
export class SlotsModule {}
