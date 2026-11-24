import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../schemas/user.schema';
import { AdminService } from './admin.service';
import { RevenueTrendQueryDto } from './dto/revenue-trend-query.dto';

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get()
  findAll() {
    return { module: 'admin', status: 'not implemented' };
  }

  @ApiOperation({
    summary:
      'Dashboard overview stats: bookings, revenue, inspectors, customers',
  })
  @Get('stats/dashboard')
  async dashboardStats() {
    return this.adminService.dashboardStats();
  }

  @ApiOperation({
    summary: 'Daily booking count + revenue for the last N days',
  })
  @Get('stats/revenue-trend')
  async revenueTrend(@Query() query: RevenueTrendQueryDto) {
    return this.adminService.revenueTrend(query.days);
  }

  @ApiOperation({ summary: 'Top 5 cities by booking count' })
  @Get('stats/cities')
  async topCities() {
    return this.adminService.topCities(5);
  }
}
