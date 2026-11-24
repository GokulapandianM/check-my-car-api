import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { City, CitySchema } from '../../schemas/city.schema';
import { RedisModule } from '../../common/redis/redis.module';
import { BookingModelModule } from '../bookings/booking-model.module';
import { CitiesService } from './cities.service';
import { CitiesController } from './cities.controller';
import { AdminCitiesController } from './admin-cities.controller';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: City.name, schema: CitySchema }]),
    RedisModule,
    BookingModelModule,
  ],
  controllers: [CitiesController, AdminCitiesController],
  providers: [CitiesService],
  exports: [CitiesService],
})
export class CitiesModule {}
