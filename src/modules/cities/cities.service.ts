import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import Redis from 'ioredis';
import { REDIS_CLIENT } from '../../common/redis/redis.provider';
import { slugify } from '../../common/utils/slugify';
import { City, CityDocument } from '../../schemas/city.schema';
import { Booking, BookingDocument } from '../../schemas/booking.schema';
import { CreateCityDto } from './dto/create-city.dto';
import { UpdateCityDto } from './dto/update-city.dto';
import { ListCitiesQueryDto } from './dto/list-cities-query.dto';
import { CheckServiceabilityQueryDto } from './dto/check-serviceability-query.dto';
import { ServiceabilityResult } from './interfaces/serviceability.interface';

const CACHE_TTL_SECONDS = 60 * 60;
const EARTH_RADIUS_KM = 6371;

export interface CityAnalyticsRow {
  city: string;
  slug: string;
  totalBookings: number;
  revenue: number;
  inspectorCount: number;
}

@Injectable()
export class CitiesService {
  constructor(
    @InjectModel(City.name) private readonly cityModel: Model<CityDocument>,
    @InjectModel(Booking.name)
    private readonly bookingModel: Model<BookingDocument>,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  async list(query: ListCitiesQueryDto): Promise<City[]> {
    const cacheKey = `cities:list:${query.isActive ?? 'any'}:${query.includeComingSoon ? '1' : '0'}`;
    return this.cacheOrFetch(cacheKey, async () => {
      const filter: Record<string, unknown> = {};
      if (query.isActive !== undefined) filter.isActive = query.isActive;
      if (!query.includeComingSoon) filter.isComingSoon = false;
      return this.cityModel.find(filter).sort({ name: 1 }).lean().exec();
    });
  }

  // Uncached, raw lookup for cross-module use (e.g. SlotsService reading
  // maxBookingsPerSlot) — distinct from the cached public methods above.
  async findById(id: string): Promise<CityDocument | null> {
    return this.cityModel.findById(id).exec();
  }

  async findBySlug(slug: string): Promise<City> {
    const cacheKey = `cities:detail:${slug}`;
    return this.cacheOrFetch(cacheKey, async () => {
      const city = await this.cityModel.findOne({ slug }).lean().exec();
      if (!city) {
        throw new NotFoundException('City not found');
      }
      return city;
    });
  }

  async checkServiceability(
    query: CheckServiceabilityQueryDto,
  ): Promise<ServiceabilityResult> {
    if (
      !query.pincode &&
      (query.lat === undefined || query.lng === undefined)
    ) {
      throw new BadRequestException(
        'Provide either a pincode or both lat and lng',
      );
    }

    const activeCities = await this.cityModel.find({ isActive: true }).exec();
    let matchedCity: CityDocument | null = null;

    if (query.pincode) {
      matchedCity =
        activeCities.find((city) => city.pincodes.includes(query.pincode!)) ??
        null;
    } else {
      let closestCity: CityDocument | null = null;
      let closestDistance = Infinity;
      for (const city of activeCities) {
        if (!city.centerCoordinates) continue;
        const distance = this.haversineDistanceKm(
          query.lat!,
          query.lng!,
          city.centerCoordinates.lat,
          city.centerCoordinates.lng,
        );
        if (distance < closestDistance) {
          closestDistance = distance;
          closestCity = city;
        }
      }
      if (closestCity && closestDistance <= closestCity.serviceRadius) {
        matchedCity = closestCity;
      }
    }

    return {
      isServiceable: matchedCity !== null,
      city: matchedCity
        ? {
            id: String(matchedCity._id),
            name: matchedCity.name,
            slug: matchedCity.slug,
          }
        : null,
      nearestInspectorDistance: null,
    };
  }

  async create(dto: CreateCityDto): Promise<CityDocument> {
    const slug = slugify(dto.name);
    const existing = await this.cityModel
      .findOne({ $or: [{ name: dto.name }, { slug }] })
      .exec();
    if (existing) {
      throw new ConflictException('City already exists');
    }
    const city = new this.cityModel({
      ...dto,
      slug,
      launchedAt: dto.launchedAt ? new Date(dto.launchedAt) : null,
    });
    const saved = await city.save();
    await this.invalidateListCache();
    return saved;
  }

  async update(id: string, dto: UpdateCityDto): Promise<CityDocument> {
    const update: Record<string, unknown> = { ...dto };
    if (dto.name) {
      update.slug = slugify(dto.name);
    }
    if (dto.launchedAt) {
      update.launchedAt = new Date(dto.launchedAt);
    }
    const city = await this.cityModel
      .findByIdAndUpdate(id, update, { new: true })
      .exec();
    if (!city) {
      throw new NotFoundException('City not found');
    }
    await this.invalidateListCache();
    await this.redis.del(`cities:detail:${city.slug}`);
    return city;
  }

  async analytics(): Promise<CityAnalyticsRow[]> {
    const cities = await this.cityModel.find().exec();
    return Promise.all(
      cities.map(async (city) => {
        const bookings = await this.bookingModel
          .find({ cityId: city._id })
          .exec();
        const revenue = bookings.reduce((sum, b) => sum + b.amount, 0);
        return {
          city: city.name,
          slug: city.slug,
          totalBookings: bookings.length,
          revenue,
          inspectorCount: city.inspectorCount,
        };
      }),
    );
  }

  private async cacheOrFetch<T>(
    cacheKey: string,
    fetcher: () => Promise<T>,
  ): Promise<T> {
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached) as T;
    }
    const fresh = await fetcher();
    // Normalize through a JSON round-trip once here so the shape returned
    // is identical whether it came from cache or a fresh query (ObjectId
    // -> string, Date -> ISO string) — otherwise cache hits and misses
    // would return subtly different shapes to callers.
    const normalized = JSON.parse(JSON.stringify(fresh)) as T;
    await this.redis.set(
      cacheKey,
      JSON.stringify(normalized),
      'EX',
      CACHE_TTL_SECONDS,
    );
    return normalized;
  }

  private async invalidateListCache(): Promise<void> {
    const keys = await this.redis.keys('cities:list:*');
    if (keys.length > 0) {
      await this.redis.del(...keys);
    }
  }

  private haversineDistanceKm(
    lat1: number,
    lng1: number,
    lat2: number,
    lng2: number,
  ): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return EARTH_RADIUS_KM * c;
  }
}
