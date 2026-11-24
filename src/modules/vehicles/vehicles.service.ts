import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Vehicle, VehicleDocument } from '../../schemas/vehicle.schema';
import { Booking, BookingDocument } from '../../schemas/booking.schema';
import { BookingStatus } from '../../common/enums/booking-status.enum';
import { VehicleMasterService } from '../vehicle-master/vehicle-master.service';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';

const MAX_VEHICLES_PER_USER = 10;
const POPULATE_BRAND = 'name slug logoUrl';
const POPULATE_MODEL = 'name slug category';

@Injectable()
export class VehiclesService {
  constructor(
    @InjectModel(Vehicle.name)
    private readonly vehicleModel: Model<VehicleDocument>,
    @InjectModel(Booking.name)
    private readonly bookingModel: Model<BookingDocument>,
    private readonly vehicleMasterService: VehicleMasterService,
  ) {}

  async create(
    userId: string,
    dto: CreateVehicleDto,
  ): Promise<VehicleDocument> {
    const count = await this.vehicleModel
      .countDocuments({ owner: userId })
      .exec();
    if (count >= MAX_VEHICLES_PER_USER) {
      throw new BadRequestException(
        `You can save up to ${MAX_VEHICLES_PER_USER} vehicles`,
      );
    }

    await this.validateBrandModelYear(dto.brandId, dto.modelId, dto.year);
    await this.assertRegistrationNumberFree(userId, dto.registrationNumber);

    const vehicle = new this.vehicleModel({
      owner: userId,
      brandId: dto.brandId,
      modelId: dto.modelId,
      year: dto.year,
      variant: dto.variant,
      fuelType: dto.fuelType,
      transmissionType: dto.transmission,
      color: dto.color,
      registrationNumber: dto.registrationNumber?.toUpperCase(),
      vin: dto.vin,
      odometer: dto.odometer,
    });
    const saved = await vehicle.save();
    return saved.populate([
      { path: 'brandId', select: POPULATE_BRAND },
      { path: 'modelId', select: POPULATE_MODEL },
    ]);
  }

  async listForUser(userId: string): Promise<VehicleDocument[]> {
    return this.vehicleModel
      .find({ owner: userId })
      .populate('brandId', POPULATE_BRAND)
      .populate('modelId', POPULATE_MODEL)
      .sort({ createdAt: -1 })
      .exec();
  }

  async findOwned(userId: string, vehicleId: string): Promise<VehicleDocument> {
    const vehicle = await this.vehicleModel
      .findById(vehicleId)
      .populate('brandId', POPULATE_BRAND)
      .populate('modelId', POPULATE_MODEL)
      .exec();
    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }
    if (String(vehicle.owner) !== userId) {
      throw new ForbiddenException('You do not have access to this vehicle');
    }
    return vehicle;
  }

  async update(
    userId: string,
    vehicleId: string,
    dto: UpdateVehicleDto,
  ): Promise<VehicleDocument> {
    const vehicle = await this.getOwnedRaw(userId, vehicleId);

    if (dto.brandId || dto.modelId || dto.year !== undefined) {
      const brandId = dto.brandId ?? String(vehicle.brandId);
      const modelId = dto.modelId ?? String(vehicle.modelId);
      const year = dto.year ?? vehicle.year;
      await this.validateBrandModelYear(brandId, modelId, year);
    }
    if (dto.registrationNumber) {
      await this.assertRegistrationNumberFree(
        userId,
        dto.registrationNumber,
        vehicleId,
      );
    }

    const { transmission, ...rest } = dto;
    const update: Record<string, unknown> = { ...rest };
    if (transmission) {
      update.transmissionType = transmission;
    }
    if (dto.registrationNumber) {
      update.registrationNumber = dto.registrationNumber.toUpperCase();
    }

    const updated = await this.vehicleModel
      .findByIdAndUpdate(vehicleId, update, { new: true })
      .populate('brandId', POPULATE_BRAND)
      .populate('modelId', POPULATE_MODEL)
      .exec();
    return updated!;
  }

  async remove(userId: string, vehicleId: string): Promise<void> {
    await this.getOwnedRaw(userId, vehicleId);

    // Not .exists() — in this Mongoose version it does not cast a string
    // id against an ObjectId-typed path the way .findOne() reliably does,
    // so it silently never matched anything here.
    const activeBooking = await this.bookingModel
      .findOne({
        vehicle: vehicleId,
        status: { $nin: [BookingStatus.COMPLETED, BookingStatus.CANCELLED] },
      })
      .exec();
    if (activeBooking) {
      throw new BadRequestException(
        'Cannot delete a vehicle that is used in an active booking',
      );
    }

    await this.vehicleModel.findByIdAndDelete(vehicleId).exec();
  }

  // Raw (unpopulated) fetch for internal use where brandId/modelId must
  // stay as ObjectIds — update()'s fallback-to-existing-value logic and
  // its ownership check both need that, not a populated object.
  private async getOwnedRaw(
    userId: string,
    vehicleId: string,
  ): Promise<VehicleDocument> {
    const vehicle = await this.vehicleModel.findById(vehicleId).exec();
    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }
    if (String(vehicle.owner) !== userId) {
      throw new ForbiddenException('You do not have access to this vehicle');
    }
    return vehicle;
  }

  private async validateBrandModelYear(
    brandId: string,
    modelId: string,
    year: number,
  ): Promise<void> {
    const brand = await this.vehicleMasterService.findBrandById(brandId);
    if (!brand) {
      throw new NotFoundException('Brand not found');
    }
    const model = await this.vehicleMasterService.findModelById(modelId);
    if (!model) {
      throw new NotFoundException('Model not found');
    }
    if (String(model.brandId) !== brandId) {
      throw new BadRequestException('Model does not belong to the given brand');
    }
    if (year < model.yearsAvailable.from || year > model.yearsAvailable.to) {
      throw new BadRequestException(
        `Year must be between ${model.yearsAvailable.from} and ${model.yearsAvailable.to} for this model`,
      );
    }
  }

  private async assertRegistrationNumberFree(
    userId: string,
    registrationNumber: string | undefined,
    excludeVehicleId?: string,
  ): Promise<void> {
    if (!registrationNumber) {
      return;
    }
    const filter: Record<string, unknown> = {
      owner: userId,
      registrationNumber: registrationNumber.toUpperCase(),
    };
    if (excludeVehicleId) {
      filter._id = { $ne: excludeVehicleId };
    }
    const existing = await this.vehicleModel.findOne(filter).exec();
    if (existing) {
      throw new ConflictException(
        'You already have a saved vehicle with this registration number',
      );
    }
  }

  // Used by BookingsService.adminList to let the admin "search" box match
  // on registration number too, without that service needing its own
  // Vehicle model injection.
  async findIdsByRegistration(pattern: RegExp): Promise<string[]> {
    const vehicles = await this.vehicleModel
      .find({ registrationNumber: pattern })
      .select('_id')
      .exec();
    return vehicles.map((v) => String(v._id));
  }
}
