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
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UserDocument } from '../../schemas/user.schema';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { RescheduleBookingDto } from './dto/reschedule-booking.dto';
import { CancelBookingDto } from './dto/cancel-booking.dto';
import { ListBookingsQueryDto } from './dto/list-bookings-query.dto';

@ApiTags('bookings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @ApiOperation({ summary: 'Create a booking' })
  @ApiResponse({ status: 400, description: 'Invalid slot, city, or coupon' })
  @ApiResponse({ status: 404, description: 'Vehicle or city not found' })
  @Post()
  async create(
    @CurrentUser() user: UserDocument,
    @Body() dto: CreateBookingDto,
  ) {
    return this.bookingsService.create(String(user._id), dto);
  }

  @ApiOperation({ summary: 'List my bookings' })
  @Get()
  async list(
    @CurrentUser() user: UserDocument,
    @Query() query: ListBookingsQueryDto,
  ) {
    return this.bookingsService.listForUser(String(user._id), query);
  }

  @ApiOperation({ summary: 'Get a booking by id' })
  @ApiResponse({ status: 404, description: 'Booking not found' })
  @Get(':id')
  async get(@CurrentUser() user: UserDocument, @Param('id') id: string) {
    return this.bookingsService.findOwned(String(user._id), id);
  }

  @ApiOperation({ summary: 'Reschedule a booking' })
  @ApiResponse({
    status: 400,
    description: 'Booking is terminal or slot unavailable',
  })
  @Patch(':id/reschedule')
  async reschedule(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
    @Body() dto: RescheduleBookingDto,
  ) {
    return this.bookingsService.reschedule(String(user._id), id, dto);
  }

  @ApiOperation({ summary: 'Cancel a booking' })
  @ApiResponse({ status: 400, description: 'Booking is already terminal' })
  @Patch(':id/cancel')
  async cancel(
    @CurrentUser() user: UserDocument,
    @Param('id') id: string,
    @Body() dto: CancelBookingDto,
  ) {
    return this.bookingsService.cancel(String(user._id), id, dto);
  }
}
