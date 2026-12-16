import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsMongoId,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ServiceType } from '../../../common/enums/service-type.enum';
import { PackageTier } from '../../../common/enums/package-tier.enum';
import { SEATING_CAPACITIES, SeatingCapacity } from '../config/pricing.config';

export class CreateBookingDto {
  @ApiProperty()
  @IsMongoId()
  vehicleId!: string;

  @ApiProperty({ enum: ServiceType })
  @IsEnum(ServiceType)
  serviceType!: ServiceType;

  @ApiPropertyOptional({
    enum: SEATING_CAPACITIES,
    description: 'Car size — required for used_car and pdi (priced by seats)',
  })
  @IsOptional()
  @IsIn(SEATING_CAPACITIES)
  seatingCapacity?: SeatingCapacity;

  // Retired: used-car Standard/Comprehensive packages were replaced by
  // seat-based pricing. Still accepted (and ignored) so a browser tab
  // opened before the change doesn't hit a validation error.
  @ApiPropertyOptional({ enum: PackageTier, deprecated: true })
  @IsOptional()
  @IsEnum(PackageTier)
  packageTier?: PackageTier;

  @ApiProperty()
  @IsMongoId()
  cityId!: string;

  @ApiProperty({ example: '2026-02-20' })
  @IsDateString()
  date!: string;

  @ApiProperty({ example: '10:00' })
  @IsString()
  timeSlot!: string;

  @ApiProperty({ example: '221B, Baker Street, Anna Nagar' })
  @IsString()
  @MaxLength(300)
  address!: string;

  @ApiPropertyOptional({ example: 'WELCOME10' })
  @IsOptional()
  @IsString()
  couponCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
