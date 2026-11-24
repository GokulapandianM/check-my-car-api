import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  InspectionTemplate,
  InspectionTemplateSchema,
} from '../../schemas/inspection-template.schema';
import { BookingModelModule } from '../bookings/booking-model.module';
import { InspectionTemplatesService } from './inspection-templates.service';
import { InspectionTemplatesController } from './inspection-templates.controller';
import { AdminInspectionTemplatesController } from './admin-inspection-templates.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: InspectionTemplate.name, schema: InspectionTemplateSchema },
    ]),
    BookingModelModule,
  ],
  controllers: [
    InspectionTemplatesController,
    AdminInspectionTemplatesController,
  ],
  providers: [InspectionTemplatesService],
  exports: [InspectionTemplatesService],
})
export class InspectionTemplatesModule {}
