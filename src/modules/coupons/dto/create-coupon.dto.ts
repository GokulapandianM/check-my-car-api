import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { DiscountType } from '../../../common/enums/discount-type.enum';
import { ServiceType } from '../../../common/enums/service-type.enum';

export class CreateCouponDto {
  @ApiProperty({ example: 'WELCOME10' })
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{3,30}$/, {
    message: 'Code must be 3-30 letters/digits/underscores/hyphens',
  })
  code!: string;

  @ApiProperty({ example: '10% off for first-time customers' })
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  description!: string;

  @ApiProperty({ enum: DiscountType })
  @IsEnum(DiscountType)
  discountType!: DiscountType;

  @ApiProperty({ example: 10 })
  @IsNumber()
  @Min(0)
  discountValue!: number;

  @ApiPropertyOptional({ example: 200 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxDiscountAmount?: number;

  @ApiPropertyOptional({ example: 0, default: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  minOrderAmount?: number;

  @ApiPropertyOptional({
    enum: ServiceType,
    isArray: true,
    description: 'Empty/omitted = all services',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsEnum(ServiceType, { each: true })
  applicableServices?: ServiceType[];

  @ApiPropertyOptional({
    type: [String],
    description: 'City ids — empty/omitted = all cities',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsMongoId({ each: true })
  applicableCities?: string[];

  @ApiPropertyOptional({ description: 'Omit for unlimited total uses' })
  @IsOptional()
  @IsNumber()
  @Min(1)
  usageLimit?: number;

  @ApiPropertyOptional({ description: 'Omit for unlimited uses per user' })
  @IsOptional()
  @IsNumber()
  @Min(1)
  usagePerUser?: number;

  @ApiProperty({ example: '2026-01-01' })
  @IsDateString()
  validFrom!: string;

  @ApiProperty({ example: '2026-12-31' })
  @IsDateString()
  validUntil!: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isFirstTimeOnly?: boolean;
}
