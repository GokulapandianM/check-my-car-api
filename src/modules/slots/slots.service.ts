import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import Redis from 'ioredis';
import { REDIS_CLIENT } from '../../common/redis/redis.provider';
import { CityDocument } from '../../schemas/city.schema';
import { Booking, BookingDocument } from '../../schemas/booking.schema';
import { CitiesService } from '../cities/cities.service';
import { BookingStatus } from '../../common/enums/booking-status.enum';
import {
  ADVANCE_BOOKING_WINDOW_DAYS,
  CACHE_TTL_SECONDS,
  DEFAULT_MAX_BOOKINGS_PER_SLOT,
  MAX_DATE_RANGE_DAYS,
  MIN_ADVANCE_NOTICE_HOURS,
  SLOT_DEFINITIONS,
} from './config/slot-config';
import { GetAvailableSlotsQueryDto } from './dto/get-available-slots-query.dto';
import { GetAvailableDatesQueryDto } from './dto/get-available-dates-query.dto';
import {
  AvailableDateResult,
  AvailableSlotsResult,
} from './interfaces/slot-availability.interface';

interface BookingCountRow {
  _id: string;
  count: number;
}

@Injectable()
export class SlotsService {
  constructor(
    private readonly citiesService: CitiesService,
    @InjectModel(Booking.name)
    private readonly bookingModel: Model<BookingDocument>,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  // No real inspector-availability/schedule data model exists yet (Users
  // with role=inspector carry no per-city schedule, and a booking isn't
  // matched to a specific inspector until an admin assigns one later) —
  // so "an inspector is already allocated this slot" is approximated by
  // City.maxBookingsPerSlot, kept equal to the city's real active
  // inspector headcount (see the Chennai seed) rather than an arbitrary
  // number: once that many bookings exist for a slot, every inspector
  // really is spoken for.
  async getAvailableSlots(
    dto: GetAvailableSlotsQueryDto,
  ): Promise<AvailableSlotsResult> {
    const city = await this.citiesService.findById(dto.cityId);
    if (!city) {
      throw new NotFoundException('City not found');
    }

    const requestedDate = this.parseDateOnly(dto.date);
    this.assertWithinBookingWindow(requestedDate);

    const cacheKey = `slots:available:${dto.cityId}:${dto.date}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached) as AvailableSlotsResult;
    }

    const result = await this.computeAvailableSlots(
      city,
      dto.date,
      requestedDate,
    );
    await this.redis.set(
      cacheKey,
      JSON.stringify(result),
      'EX',
      CACHE_TTL_SECONDS,
    );
    return result;
  }

  async getAvailableDates(
    dto: GetAvailableDatesQueryDto,
  ): Promise<AvailableDateResult[]> {
    const city = await this.citiesService.findById(dto.cityId);
    if (!city) {
      throw new NotFoundException('City not found');
    }

    const from = this.parseDateOnly(dto.from);
    const to = this.parseDateOnly(dto.to);
    if (to < from) {
      throw new BadRequestException('`to` must not be before `from`');
    }
    const totalDays =
      Math.round((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000)) + 1;
    if (totalDays > MAX_DATE_RANGE_DAYS) {
      throw new BadRequestException(
        `Range cannot exceed ${MAX_DATE_RANGE_DAYS} days`,
      );
    }

    const cacheKey = `slots:available-dates:${dto.cityId}:${dto.from}:${dto.to}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached) as AvailableDateResult[];
    }

    const today = this.startOfToday();
    const windowEnd = this.addDays(today, ADVANCE_BOOKING_WINDOW_DAYS);

    const results: AvailableDateResult[] = [];
    for (let i = 0; i < totalDays; i++) {
      const d = this.addDays(from, i);
      const dateStr = this.formatDate(d);
      if (d < today || d > windowEnd) {
        results.push({
          date: dateStr,
          hasAvailability: false,
          totalAvailable: 0,
        });
        continue;
      }
      const daySlots = await this.computeAvailableSlots(city, dateStr, d);
      const totalAvailable = daySlots.slots.reduce(
        (sum, s) => sum + s.spotsLeft,
        0,
      );
      results.push({
        date: dateStr,
        hasAvailability: totalAvailable > 0,
        totalAvailable,
      });
    }

    await this.redis.set(
      cacheKey,
      JSON.stringify(results),
      'EX',
      CACHE_TTL_SECONDS,
    );
    return results;
  }

  // Used by BookingsService at create/reschedule time to confirm a
  // specific slot still has room, right before actually reserving it.
  // Throws the same window/city errors getAvailableSlots does, plus a
  // dedicated conflict error when the slot itself is full.
  async assertSlotAvailable(
    cityId: string,
    date: string,
    time: string,
  ): Promise<void> {
    const result = await this.getAvailableSlots({ cityId, date });
    const slot = result.slots.find((s) => s.time === time);
    if (!slot) {
      throw new BadRequestException('Invalid time slot');
    }
    if (!slot.available) {
      throw new BadRequestException(
        'This time slot is no longer available — please choose another',
      );
    }
  }

  // The Bookings module calls this after creating/rescheduling/cancelling
  // a booking so stale cached availability doesn't linger for the rest of
  // the 5-minute TTL.
  async invalidateCache(cityId: string, date: string): Promise<void> {
    await this.redis.del(`slots:available:${cityId}:${date}`);
    const keys = await this.redis.keys(`slots:available-dates:${cityId}:*`);
    if (keys.length > 0) {
      await this.redis.del(...keys);
    }
  }

  private async computeAvailableSlots(
    city: CityDocument,
    dateStr: string,
    dateOnly: Date,
  ): Promise<AvailableSlotsResult> {
    // Sunday is a week off — every slot is unavailable, no bookings query
    // needed.
    if (dateOnly.getDay() === 0) {
      return {
        date: dateStr,
        city: city.name,
        slots: SLOT_DEFINITIONS.map((def) => ({
          time: def.time,
          period: def.period,
          available: false,
          spotsLeft: 0,
        })),
      };
    }

    const maxPerSlot = city.maxBookingsPerSlot ?? DEFAULT_MAX_BOOKINGS_PER_SLOT;
    const dayEnd = this.addDays(dateOnly, 1);

    const bookingCounts = await this.bookingModel
      .aggregate<BookingCountRow>([
        {
          $match: {
            cityId: city._id,
            scheduledDate: { $gte: dateOnly, $lt: dayEnd },
            status: { $ne: BookingStatus.CANCELLED },
          },
        },
        { $group: { _id: '$scheduledTimeSlot', count: { $sum: 1 } } },
      ])
      .exec();
    const countsByTime = new Map(
      bookingCounts.map((row) => [row._id, row.count]),
    );

    const now = new Date();
    const minAdvanceMs = MIN_ADVANCE_NOTICE_HOURS * 60 * 60 * 1000;

    const slots = SLOT_DEFINITIONS.map((def) => {
      const slotDateTime = new Date(`${dateStr}T${def.time}:00`);
      const blockedByAdvanceNotice =
        slotDateTime.getTime() - now.getTime() < minAdvanceMs;
      const booked = countsByTime.get(def.time) ?? 0;
      const spotsLeft = blockedByAdvanceNotice
        ? 0
        : Math.max(0, maxPerSlot - booked);
      return {
        time: def.time,
        period: def.period,
        available: spotsLeft > 0,
        spotsLeft,
      };
    });

    return { date: dateStr, city: city.name, slots };
  }

  private assertWithinBookingWindow(date: Date): void {
    const today = this.startOfToday();
    const windowEnd = this.addDays(today, ADVANCE_BOOKING_WINDOW_DAYS);
    if (date < today || date > windowEnd) {
      throw new BadRequestException(
        `Date must be within the next ${ADVANCE_BOOKING_WINDOW_DAYS} days`,
      );
    }
  }

  private parseDateOnly(value: string): Date {
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day);
  }

  private startOfToday(): Date {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  private addDays(date: Date, days: number): Date {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  }

  private formatDate(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}
