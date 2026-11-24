import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { ReportsService } from './reports.service';

interface GenerateReportJobData {
  reportId: string;
}

@Processor('reports')
export class ReportsProcessor extends WorkerHost {
  private readonly logger = new Logger(ReportsProcessor.name);

  constructor(private readonly reportsService: ReportsService) {
    super();
  }

  async process(job: Job<GenerateReportJobData>): Promise<void> {
    this.logger.log(`Generating PDF for report ${job.data.reportId}`);
    await this.reportsService.generate(job.data.reportId);
  }
}
