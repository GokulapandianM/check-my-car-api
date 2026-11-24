import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CitiesService } from './cities.service';
import { ListCitiesQueryDto } from './dto/list-cities-query.dto';
import { CheckServiceabilityQueryDto } from './dto/check-serviceability-query.dto';

@ApiTags('cities')
@Controller('cities')
export class CitiesController {
  constructor(private readonly citiesService: CitiesService) {}

  @ApiOperation({ summary: 'List cities' })
  @Get()
  async list(@Query() query: ListCitiesQueryDto) {
    return this.citiesService.list(query);
  }

  // Must be declared before ':slug' — Nest matches routes in declaration
  // order, and 'check-serviceability' would otherwise be captured as a
  // slug value instead of reaching this handler.
  @ApiOperation({
    summary: 'Check whether a pincode or lat/lng is serviceable',
  })
  @ApiResponse({
    status: 400,
    description: 'Neither pincode nor lat/lng provided',
  })
  @Get('check-serviceability')
  async checkServiceability(@Query() query: CheckServiceabilityQueryDto) {
    return this.citiesService.checkServiceability(query);
  }

  @ApiOperation({ summary: 'Get a single city by slug' })
  @ApiResponse({ status: 404, description: 'City not found' })
  @Get(':slug')
  async getBySlug(@Param('slug') slug: string) {
    return this.citiesService.findBySlug(slug);
  }
}
