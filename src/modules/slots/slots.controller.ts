import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SlotsService } from './slots.service';
import { GetAvailableSlotsQueryDto } from './dto/get-available-slots-query.dto';
import { GetAvailableDatesQueryDto } from './dto/get-available-dates-query.dto';

@ApiTags('slots')
@Controller('slots')
export class SlotsController {
  constructor(private readonly slotsService: SlotsService) {}

  @ApiOperation({ summary: 'Get available time slots for a date + city' })
  @ApiResponse({
    status: 400,
    description: 'Date outside the 30-day booking window',
  })
  @ApiResponse({ status: 404, description: 'City not found' })
  @Get('available')
  async available(@Query() query: GetAvailableSlotsQueryDto) {
    return this.slotsService.getAvailableSlots(query);
  }

  @ApiOperation({ summary: 'Get slot-availability status across a date range' })
  @ApiResponse({ status: 404, description: 'City not found' })
  @Get('available-dates')
  async availableDates(@Query() query: GetAvailableDatesQueryDto) {
    return this.slotsService.getAvailableDates(query);
  }
}
