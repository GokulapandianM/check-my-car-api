import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ReportsService } from './reports.service';

// Deliberately no guards at all — access is gated entirely by possession
// of the unguessable shareToken (see report-number-generator.service.ts),
// the same model as "anyone with the link" sharing.
@ApiTags('public-reports')
@Controller('reports/public')
export class PublicReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @ApiOperation({ summary: 'Get a shared report by its public token' })
  @ApiResponse({
    status: 404,
    description: 'Report not found or not ready yet',
  })
  @Get(':shareToken/view')
  async getView(@Param('shareToken') shareToken: string) {
    return this.reportsService.getPublicViewData(shareToken);
  }

  @ApiOperation({
    summary: 'Get a fresh presigned download URL for a shared report',
  })
  @ApiResponse({
    status: 404,
    description: 'Report not found or not ready yet',
  })
  @Get(':shareToken/download')
  async download(@Param('shareToken') shareToken: string) {
    return this.reportsService.getPublicDownloadUrl(shareToken);
  }
}
