import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Inspection, InspectionSchema } from '../../schemas/inspection.schema';
import { BookingModelModule } from '../bookings/booking-model.module';
import { InspectionTemplatesModule } from '../inspection-templates/inspection-templates.module';
import { ReportsModule } from '../reports/reports.module';
import { UsersModule } from '../users/users.module';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { InspectionsController } from './inspections.controller';
import { AdminInspectionsController } from './admin-inspections.controller';
import { InspectionsService } from './inspections.service';
import { InspectionScoringService } from './inspection-scoring.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Inspection.name, schema: InspectionSchema },
    ]),
    BookingModelModule,
    InspectionTemplatesModule,
    ReportsModule,
    UsersModule,
    VehiclesModule,
  ],
  controllers: [InspectionsController, AdminInspectionsController],
  providers: [InspectionsService, InspectionScoringService],
  exports: [MongooseModule, InspectionsService, InspectionScoringService],
})
export class InspectionsModule {}
