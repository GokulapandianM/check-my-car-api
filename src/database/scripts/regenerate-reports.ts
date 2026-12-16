// Re-renders already-generated report PDFs with the current template — run
// after changing the report design so existing customers get the new look.
// The report number, share link and scores stay the same; only the PDF file
// is replaced.
//
// Usage (prod container): node dist/database/scripts/regenerate-reports.js RPT-XXXXXXXX [RPT-...]
//                         node dist/database/scripts/regenerate-reports.js --all
// Usage (local):          npx ts-node src/database/scripts/regenerate-reports.ts --all
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AppModule } from '../../app.module';
import { Report, ReportDocument } from '../../schemas/report.schema';
import { ReportStatus } from '../../common/enums/report-status.enum';
import { ReportsService } from '../../modules/reports/reports.service';

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    throw new Error('Pass one or more report numbers, or --all');
  }

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  try {
    const reportModel = app.get<Model<ReportDocument>>(
      getModelToken(Report.name),
    );
    const reportsService = app.get(ReportsService);

    const filter = args.includes('--all')
      ? { status: ReportStatus.GENERATED }
      : { reportNumber: { $in: args } };
    const reports = await reportModel
      .find(filter)
      .select('reportNumber')
      .exec();
    if (reports.length === 0) console.log('No matching reports found.');

    let failed = 0;
    for (const report of reports) {
      try {
        await reportsService.generate(String(report._id));
        console.log(`REGENERATED ${report.reportNumber}`);
      } catch (err) {
        failed++;
        console.error(`FAILED      ${report.reportNumber}: ${String(err)}`);
      }
    }
    if (failed > 0) process.exitCode = 1;
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
