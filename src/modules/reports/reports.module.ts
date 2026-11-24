import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BullModule } from '@nestjs/bullmq';
import { Report, ReportSchema } from '../../schemas/report.schema';
import { Inspection, InspectionSchema } from '../../schemas/inspection.schema';
import { BookingModelModule } from '../bookings/booking-model.module';
import { UploadsModule } from '../uploads/uploads.module';
import { ReportsController } from './reports.controller';
import { CustomerReportsController } from './customer-reports.controller';
import { PublicReportsController } from './public-reports.controller';
import { ReportsService } from './reports.service';
import { ReportsProcessor } from './reports.processor';
import { ReportNumberGeneratorService } from './report-number-generator.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Report.name, schema: ReportSchema },
      { name: Inspection.name, schema: InspectionSchema },
    ]),
    BullModule.registerQueue({ name: 'reports' }),
    BookingModelModule,
    UploadsModule,
  ],
  // Order matters: ReportsController's `GET :id` would otherwise swallow
  // literal paths like `/reports/my` or `/reports/public` as `:id` — the
  // more specific controllers must register first.
  controllers: [
    CustomerReportsController,
    PublicReportsController,
    ReportsController,
  ],
  providers: [ReportsService, ReportsProcessor, ReportNumberGeneratorService],
  exports: [MongooseModule, ReportsService],
})
export class ReportsModule {}
