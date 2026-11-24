import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../schemas/user.schema';
import { BookingsService } from './bookings.service';
import { AdminListBookingsQueryDto } from './dto/admin-list-bookings-query.dto';
import { AssignInspectorDto } from './dto/assign-inspector.dto';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto';
import { UpdateAdminNotesDto } from './dto/update-admin-notes.dto';
import { BulkAssignInspectorDto } from './dto/bulk-assign-inspector.dto';
import { BulkCancelDto } from './dto/bulk-cancel.dto';

@ApiTags('admin-bookings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('admin/bookings')
export class AdminBookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @ApiOperation({ summary: 'List bookings, paginated with filters' })
  @Get()
  async list(@Query() query: AdminListBookingsQueryDto) {
    return this.bookingsService.adminList(query);
  }

  @ApiOperation({
    summary: 'Booking stats: counts by status, revenue by service type',
  })
  @Get('analytics')
  async analytics() {
    return this.bookingsService.analytics();
  }

  @ApiOperation({ summary: 'Get a booking by id' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @Get(':id')
  async get(@Param('id') id: string) {
    return this.bookingsService.adminGetById(id);
  }

  @ApiOperation({ summary: 'Assign an inspector to a booking' })
  @ApiResponse({
    status: 400,
    description: 'Target user is not an inspector, or booking is terminal',
  })
  @ApiResponse({ status: 404, description: 'Booking or inspector not found' })
  @Patch(':id/assign-inspector')
  async assignInspector(
    @Param('id') id: string,
    @Body() dto: AssignInspectorDto,
  ) {
    return this.bookingsService.adminAssignInspector(id, dto);
  }

  @ApiOperation({ summary: 'Update a booking status' })
  @ApiResponse({ status: 400, description: 'Illegal status transition' })
  @Patch(':id/status')
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateBookingStatusDto,
  ) {
    return this.bookingsService.adminUpdateStatus(id, dto);
  }

  @ApiOperation({
    summary: "Set a booking's admin note (replaces any existing note)",
  })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @Patch(':id/notes')
  async updateNotes(@Param('id') id: string, @Body() dto: UpdateAdminNotesDto) {
    return this.bookingsService.adminUpdateNotes(id, dto.adminNotes);
  }

  @ApiOperation({
    summary:
      'Assign one inspector to multiple bookings — per-booking success/failure, not all-or-nothing',
  })
  @Post('bulk/assign-inspector')
  async bulkAssignInspector(@Body() dto: BulkAssignInspectorDto) {
    return this.bookingsService.adminBulkAssignInspector(
      dto.bookingIds,
      dto.inspectorId,
    );
  }

  @ApiOperation({
    summary:
      'Cancel multiple bookings — per-booking success/failure, not all-or-nothing',
  })
  @Post('bulk/cancel')
  async bulkCancel(@Body() dto: BulkCancelDto) {
    return this.bookingsService.adminBulkCancel(dto.bookingIds, dto.reason);
  }
}
