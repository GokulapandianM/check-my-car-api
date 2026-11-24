import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { VehicleBodyCategory } from '../../../common/enums/vehicle-body-category.enum';
import { FuelType, TransmissionType } from '../../../common/enums/vehicle.enum';

class YearsAvailableDto {
  @ApiProperty({ example: 2015 })
  @IsInt()
  @Min(1990)
  from!: number;

  @ApiProperty({ example: 2026 })
  @IsInt()
  @Max(2100)
  to!: number;
}

export class CreateModelDto {
  @ApiProperty()
  @IsMongoId()
  brandId!: string;

  @ApiProperty({ example: 'Swift' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @ApiProperty({ enum: VehicleBodyCategory })
  @IsEnum(VehicleBodyCategory)
  category!: VehicleBodyCategory;

  @ApiProperty({ enum: FuelType, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(FuelType, { each: true })
  fuelTypes!: FuelType[];

  @ApiProperty({ enum: TransmissionType, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(TransmissionType, { each: true })
  transmissionTypes!: TransmissionType[];

  @ApiProperty({ type: YearsAvailableDto })
  @ValidateNested()
  @Type(() => YearsAvailableDto)
  yearsAvailable!: YearsAvailableDto;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
