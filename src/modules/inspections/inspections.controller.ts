import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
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
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserDocument, UserRole } from '../../schemas/user.schema';
import { InspectionsService } from './inspections.service';
import { SaveInspectionResponsesDto } from './dto/save-inspection-responses.dto';

@ApiTags('inspections')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('inspections')
export class InspectionsController {
  constructor(private readonly inspectionsService: InspectionsService) {}

  @ApiOperation({
    summary: "The inspector's personal worklist of assigned bookings",
  })
  @Roles(UserRole.INSPECTOR)
  @Get('queue')
  async queue(@CurrentUser() user: UserDocument) {
    return this.inspectionsService.getQueueForInspector(String(user._id));
  }

  @ApiOperation({
    summary: 'Start (or resume) an inspection for an assigned booking',
  })
  @ApiResponse({
    status: 400,
    description: 'Booking is not ready for inspection',
  })
  @ApiResponse({ status: 403, description: 'Not assigned to this booking' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @Roles(UserRole.INSPECTOR)
  @Post('start/:bookingId')
  async start(
    @CurrentUser() user: UserDocument,
    @Param('bookingId') bookingId: string,
  ) {
    return this.inspectionsService.startInspection(String(user._id), bookingId);
  }

  @ApiOperation({ summary: 'Get an inspection by id' })
  @ApiResponse({ status: 403, description: 'Not your inspection' })
  @ApiResponse({ status: 404, description: 'Inspection not found' })
  @Roles(UserRole.INSPECTOR)
  @Get(':id')
  async getById(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.inspectionsService.getById(
      { userId: String(user._id), role: user.role },
      id,
    );
  }

  @ApiOperation({ summary: 'Get the inspection for a given booking' })
  @ApiResponse({ status: 403, description: 'Not your inspection' })
  @ApiResponse({
    status: 404,
    description: 'No inspection exists for this booking yet',
  })
  @Roles(UserRole.INSPECTOR)
  @Get('by-booking/:bookingId')
  async getByBooking(
    @CurrentUser() user: UserDocument,
    @Param('bookingId') bookingId: string,
  ) {
    return this.inspectionsService.getByBooking(
      { userId: String(user._id), role: user.role },
      bookingId,
    );
  }

  @ApiOperation({
    summary:
      'Save (upsert) checklist item responses — accepts a batch for autosave',
  })
  @ApiResponse({
    status: 400,
    description: 'Unknown item, invalid value, or inspection not editable',
  })
  @ApiResponse({ status: 403, description: 'Not your inspection' })
  @ApiResponse({ status: 404, description: 'Inspection not found' })
  @Roles(UserRole.INSPECTOR)
  @Patch(':id/responses')
  async saveResponses(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
    @Body() dto: SaveInspectionResponsesDto,
  ) {
    return this.inspectionsService.saveResponses(
      { userId: String(user._id), role: user.role },
      id,
      dto.responses,
    );
  }

  @ApiOperation({
    summary:
      'Submit the completed inspection — scores it and moves the booking to review',
  })
  @ApiResponse({
    status: 400,
    description: 'Inspection is incomplete, or not in progress',
  })
  @ApiResponse({ status: 403, description: 'Not your inspection' })
  @ApiResponse({ status: 404, description: 'Inspection not found' })
  @Roles(UserRole.INSPECTOR)
  @Post(':id/submit')
  async submit(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.inspectionsService.submit(
      { userId: String(user._id), role: user.role },
      id,
    );
  }
}
