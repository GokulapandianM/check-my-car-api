import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserDocument } from '../../schemas/user.schema';
import { ReportsService } from './reports.service';

// No @Roles here — "my own reports" is inherently self-scoped by the
// caller's own id, so any authenticated user may call these; a customer
// calling by-booking with someone else's booking id simply gets 403 from
// the ownership check inside the service, the same as an inspector or
// admin account would (neither owns a customer booking either).
@ApiTags('customer-reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('reports/my')
export class CustomerReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @ApiOperation({ summary: "List the caller's own generated reports" })
  @Get()
  async list(@CurrentUser() user: UserDocument) {
    return this.reportsService.listForCustomer(String(user._id));
  }

  @ApiOperation({
    summary:
      'Get report metadata (id, share link, status) for a booking the caller owns',
  })
  @ApiResponse({ status: 403, description: 'Not your booking' })
  @ApiResponse({
    status: 404,
    description: 'No report exists for this booking yet',
  })
  @Get('by-booking/:bookingId')
  async getByBooking(
    @CurrentUser() user: UserDocument,
    @Param('bookingId') bookingId: string,
  ) {
    return this.reportsService.getByBookingForCustomer(
      String(user._id),
      bookingId,
    );
  }

  @ApiOperation({
    summary: 'Get the full report view for the caller to render',
  })
  @ApiResponse({ status: 403, description: 'Not your report' })
  @ApiResponse({
    status: 404,
    description: 'Report not found or not ready yet',
  })
  @Get(':id/view')
  async getView(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.reportsService.getViewDataForCustomer(String(user._id), id);
  }

  @ApiOperation({ summary: 'Get a fresh presigned download URL for the PDF' })
  @ApiResponse({ status: 403, description: 'Not your report' })
  @ApiResponse({
    status: 404,
    description: 'Report not found or not ready yet',
  })
  @Get(':id/download')
  async download(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.reportsService.getDownloadUrlForCustomer(String(user._id), id);
  }
}
