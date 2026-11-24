import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Vehicle, VehicleSchema } from '../../schemas/vehicle.schema';
import { BookingModelModule } from '../bookings/booking-model.module';
import { VehicleMasterModule } from '../vehicle-master/vehicle-master.module';
import { VehiclesController } from './vehicles.controller';
import { VehiclesService } from './vehicles.service';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Vehicle.name, schema: VehicleSchema }]),
    BookingModelModule,
    VehicleMasterModule,
  ],
  controllers: [VehiclesController],
  providers: [VehiclesService],
  exports: [MongooseModule, VehiclesService],
})
export class VehiclesModule {}
