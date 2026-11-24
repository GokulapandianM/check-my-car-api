import { Controller, Get, Param, UseGuards } from '@nestjs/common';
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
import { InspectionTemplatesService } from './inspection-templates.service';

@ApiTags('inspection-templates')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.INSPECTOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
@Controller('inspection-templates')
export class InspectionTemplatesController {
  constructor(private readonly templatesService: InspectionTemplatesService) {}

  @ApiOperation({
    summary:
      "Resolve the right template for a booking (vehicle's brand tier and body style decide which default applies)",
  })
  @ApiResponse({
    status: 404,
    description: 'Booking not found, or no default template configured',
  })
  @Get('for-booking/:bookingId')
  async getForBooking(@Param('bookingId') bookingId: string) {
    return this.templatesService.getForBooking(bookingId);
  }
}
