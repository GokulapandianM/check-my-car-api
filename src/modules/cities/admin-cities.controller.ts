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
import { UserRole } from '../../schemas/user.schema';
import { CitiesService } from './cities.service';
import { CreateCityDto } from './dto/create-city.dto';
import { UpdateCityDto } from './dto/update-city.dto';

@ApiTags('admin-cities')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('admin/cities')
export class AdminCitiesController {
  constructor(private readonly citiesService: CitiesService) {}

  @ApiOperation({ summary: 'Create a city' })
  @ApiResponse({ status: 409, description: 'City already exists' })
  @Roles(UserRole.SUPER_ADMIN)
  @Post()
  async create(@Body() dto: CreateCityDto) {
    return this.citiesService.create(dto);
  }

  @ApiOperation({ summary: 'Update a city' })
  @ApiResponse({ status: 404, description: 'City not found' })
  @Roles(UserRole.SUPER_ADMIN)
  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateCityDto) {
    return this.citiesService.update(id, dto);
  }

  @ApiOperation({
    summary: 'City-wise analytics: bookings, revenue, inspector counts',
  })
  @Roles(UserRole.ADMIN)
  @Get('analytics')
  async analytics() {
    return this.citiesService.analytics();
  }
}
