import {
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
import { Brand, BrandDocument } from '../../schemas/brand.schema';
import {
  VehicleModel,
  VehicleModelDocument,
} from '../../schemas/vehicle-model.schema';
import { CreateBrandDto } from './dto/create-brand.dto';
import { CreateModelDto } from './dto/create-model.dto';
import { ListBrandsQueryDto } from './dto/list-brands-query.dto';

const CACHE_TTL_SECONDS = 24 * 60 * 60;

export interface VehicleMasterSearchResult {
  brands: Brand[];
  models: Array<VehicleModel & { brandId: Pick<Brand, 'name'> }>;
}

@Injectable()
export class VehicleMasterService {
  constructor(
    @InjectModel(Brand.name) private readonly brandModel: Model<BrandDocument>,
    @InjectModel(VehicleModel.name)
    private readonly modelModel: Model<VehicleModelDocument>,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  async listBrands(query: ListBrandsQueryDto): Promise<Brand[]> {
    const cacheKey = `vehicle-master:brands:${query.category ?? 'any'}:${query.isActive ?? 'any'}`;
    return this.cacheOrFetch(cacheKey, async () => {
      const filter: Record<string, unknown> = {};
      if (query.category) filter.category = query.category;
      if (query.isActive !== undefined) filter.isActive = query.isActive;
      return this.brandModel
        .find(filter)
        .sort({ displayOrder: 1, name: 1 })
        .lean()
        .exec();
    });
  }

  async findBrandByName(name: string): Promise<BrandDocument | null> {
    return this.brandModel.findOne({ name }).exec();
  }

  // Uncached, raw lookups for cross-module reference validation (e.g. the
  // Vehicles module confirming a saved vehicle's brandId/modelId actually
  // exist) — distinct from the cached public browsing methods above.
  async findBrandById(id: string): Promise<BrandDocument | null> {
    return this.brandModel.findById(id).exec();
  }

  async findModelById(id: string): Promise<VehicleModelDocument | null> {
    return this.modelModel.findById(id).exec();
  }

  async listModelsForBrand(brandId: string): Promise<VehicleModel[]> {
    const brand = await this.brandModel.findById(brandId).exec();
    if (!brand) {
      throw new NotFoundException('Brand not found');
    }
    const cacheKey = `vehicle-master:models:${brandId}`;
    return this.cacheOrFetch(cacheKey, () =>
      this.modelModel
        .find({ brandId, isActive: true })
        .sort({ name: 1 })
        .lean()
        .exec(),
    );
  }

  async getYearsForModel(modelId: string): Promise<number[]> {
    const model = await this.modelModel.findById(modelId).exec();
    if (!model) {
      throw new NotFoundException('Model not found');
    }
    const years: number[] = [];
    for (
      let year = model.yearsAvailable.to;
      year >= model.yearsAvailable.from;
      year--
    ) {
      years.push(year);
    }
    return years;
  }

  async search(query: string): Promise<VehicleMasterSearchResult> {
    const regex = new RegExp(query, 'i');
    const [brands, models] = await Promise.all([
      this.brandModel
        .find({ name: regex, isActive: true })
        .limit(10)
        .lean()
        .exec(),
      this.modelModel
        .find({ name: regex, isActive: true })
        .limit(20)
        .populate('brandId', 'name')
        .lean()
        .exec(),
    ]);
    return {
      brands,
      models: models as unknown as VehicleMasterSearchResult['models'],
    };
  }

  async createBrand(dto: CreateBrandDto): Promise<BrandDocument> {
    const slug = slugify(dto.name);
    const existing = await this.brandModel
      .findOne({ $or: [{ name: dto.name }, { slug }] })
      .exec();
    if (existing) {
      throw new ConflictException('Brand already exists');
    }
    const brand = new this.brandModel({ ...dto, slug });
    const saved = await brand.save();
    await this.invalidateBrandsCache();
    return saved;
  }

  async createModel(dto: CreateModelDto): Promise<VehicleModelDocument> {
    const brand = await this.brandModel.findById(dto.brandId).exec();
    if (!brand) {
      throw new NotFoundException('Brand not found');
    }
    const slug = slugify(dto.name);
    const existing = await this.modelModel
      .findOne({ brandId: dto.brandId, slug })
      .exec();
    if (existing) {
      throw new ConflictException('Model already exists for this brand');
    }
    const model = new this.modelModel({ ...dto, slug });
    const saved = await model.save();
    await this.redis.del(`vehicle-master:models:${dto.brandId}`);
    return saved;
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
    const normalized = JSON.parse(JSON.stringify(fresh)) as T;
    await this.redis.set(
      cacheKey,
      JSON.stringify(normalized),
      'EX',
      CACHE_TTL_SECONDS,
    );
    return normalized;
  }

  private async invalidateBrandsCache(): Promise<void> {
    const keys = await this.redis.keys('vehicle-master:brands:*');
    if (keys.length > 0) {
      await this.redis.del(...keys);
    }
  }
}
