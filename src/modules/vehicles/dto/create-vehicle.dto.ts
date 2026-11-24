import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { FuelType, TransmissionType } from '../../../common/enums/vehicle.enum';

export class CreateVehicleDto {
  @ApiProperty()
  @IsMongoId()
  brandId!: string;

  @ApiProperty()
  @IsMongoId()
  modelId!: string;

  @ApiProperty({ example: 2020 })
  @IsInt()
  @Min(1990)
  @Max(2100)
  year!: number;

  @ApiPropertyOptional({ example: 'ZXi Plus' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  variant?: string;

  @ApiProperty({ enum: FuelType })
  @IsEnum(FuelType)
  fuelType!: FuelType;

  @ApiProperty({ enum: TransmissionType })
  @IsEnum(TransmissionType)
  transmission!: TransmissionType;

  @ApiPropertyOptional({ example: 'Pearl White' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  color?: string;

  @ApiPropertyOptional({ example: 'MH02AB1234' })
  @IsOptional()
  @Matches(/^[A-Za-z0-9]{4,15}$/, {
    message: 'Registration number must be 4-15 letters/digits',
  })
  registrationNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  vin?: string;

  @ApiPropertyOptional({ example: 45000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  odometer?: number;
}
