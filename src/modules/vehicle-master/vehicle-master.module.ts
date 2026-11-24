import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Brand, BrandSchema } from '../../schemas/brand.schema';
import {
  VehicleModel,
  VehicleModelSchema,
} from '../../schemas/vehicle-model.schema';
import { RedisModule } from '../../common/redis/redis.module';
import { VehicleMasterService } from './vehicle-master.service';
import { VehicleMasterController } from './vehicle-master.controller';
import { AdminVehicleMasterController } from './admin-vehicle-master.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Brand.name, schema: BrandSchema },
      { name: VehicleModel.name, schema: VehicleModelSchema },
    ]),
    RedisModule,
  ],
  controllers: [VehicleMasterController, AdminVehicleMasterController],
  providers: [VehicleMasterService],
  exports: [VehicleMasterService],
})
export class VehicleMasterModule {}
