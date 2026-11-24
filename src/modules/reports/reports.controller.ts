import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserDocument, UserRole } from '../../schemas/user.schema';
import { ReportsService } from './reports.service';

@ApiTags('reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.INSPECTOR)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @ApiOperation({
    summary: 'Request (or retry) PDF generation for a completed inspection',
  })
  @ApiResponse({ status: 404, description: 'Inspection not found' })
  @Post('generate/:inspectionId')
  async generate(@Param('inspectionId') inspectionId: string) {
    return this.reportsService.requestGeneration(inspectionId);
  }

  @ApiOperation({ summary: 'Get a report by id' })
  @ApiResponse({ status: 403, description: 'Not your report' })
  @ApiResponse({ status: 404, description: 'Report not found' })
  @Get(':id')
  async getById(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.reportsService.getById(id, {
      userId: String(user._id),
      role: user.role,
    });
  }

  @ApiOperation({ summary: 'Get the report for a given inspection' })
  @ApiResponse({ status: 403, description: 'Not your report' })
  @ApiResponse({
    status: 404,
    description: 'No report exists for this inspection yet',
  })
  @Get('by-inspection/:inspectionId')
  async getByInspection(
    @CurrentUser() user: UserDocument,
    @Param('inspectionId') inspectionId: string,
  ) {
    return this.reportsService.getByInspection(inspectionId, {
      userId: String(user._id),
      role: user.role,
    });
  }

  @ApiOperation({
    summary: 'Get a fresh presigned download URL for the generated PDF',
  })
  @ApiResponse({ status: 403, description: 'Not your report' })
  @ApiResponse({
    status: 404,
    description: 'Report not found or not ready yet',
  })
  @Get(':id/download')
  async download(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.reportsService.getDownloadUrl(id, {
      userId: String(user._id),
      role: user.role,
    });
  }

  @ApiOperation({
    summary: "Get the report for a given booking (e.g. the CRM's review page)",
  })
  @ApiResponse({ status: 403, description: 'Not your report' })
  @ApiResponse({
    status: 404,
    description: 'No report exists for this booking yet',
  })
  @Get('by-booking/:bookingId')
  async getByBooking(
    @CurrentUser() user: UserDocument,
    @Param('bookingId') bookingId: string,
  ) {
    return this.reportsService.getByBooking(bookingId, {
      userId: String(user._id),
      role: user.role,
    });
  }

  @ApiOperation({
    summary: 'Get the full report view data (same as the PDF/customer view)',
  })
  @ApiResponse({ status: 403, description: 'Not your report' })
  @ApiResponse({
    status: 404,
    description: 'Report not found or not ready yet',
  })
  @Get(':id/view')
  async getView(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.reportsService.getViewData(id, {
      userId: String(user._id),
      role: user.role,
    });
  }
}
