import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsMongoId,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ServiceType } from '../../../common/enums/service-type.enum';
import { PackageTier } from '../../../common/enums/package-tier.enum';

export class CreateBookingDto {
  @ApiProperty()
  @IsMongoId()
  vehicleId!: string;

  @ApiProperty({ enum: ServiceType })
  @IsEnum(ServiceType)
  serviceType!: ServiceType;

  @ApiPropertyOptional({
    enum: PackageTier,
    description: 'Required when serviceType is used_car; ignored otherwise',
  })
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
