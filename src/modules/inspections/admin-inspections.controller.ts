import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../schemas/user.schema';
import { InspectionsService } from './inspections.service';
import { AdminListInspectionsQueryDto } from './dto/admin-list-inspections-query.dto';

@ApiTags('admin-inspections')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('admin/inspections')
export class AdminInspectionsController {
  constructor(private readonly inspectionsService: InspectionsService) {}

  @ApiOperation({
    summary:
      'List inspection-relevant bookings across every inspector, paginated with filters',
  })
  @Get()
  async list(@Query() query: AdminListInspectionsQueryDto) {
    return this.inspectionsService.adminList(query);
  }

  @ApiOperation({ summary: 'Inspection pipeline counts by stage' })
  @Get('analytics')
  async analytics() {
    return this.inspectionsService.adminAnalytics();
  }
}
