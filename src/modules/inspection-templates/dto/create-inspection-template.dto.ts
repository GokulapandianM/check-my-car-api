import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ServiceType } from '../../../common/enums/service-type.enum';
import { TemplateVehicleCategory } from '../../../common/enums/template-vehicle-category.enum';
import { InspectionItemType } from '../../../common/enums/inspection-item-type.enum';
import { InspectionItemStatus } from '../../../common/enums/inspection-item-status.enum';

export class TemplateSubItemDto {
  @ApiProperty()
  @IsString()
  id!: string;

  @ApiProperty()
  @IsString()
  label!: string;

  @ApiProperty({ enum: InspectionItemType })
  @IsEnum(InspectionItemType)
  type!: InspectionItemType;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  options?: string[];
}

export class TemplateItemDto {
  @ApiProperty()
  @IsString()
  id!: string;

  @ApiProperty()
  @IsString()
  label!: string;

  @ApiProperty({ enum: InspectionItemType })
  @IsEnum(InspectionItemType)
  type!: InspectionItemType;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  required?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  photoRequired?: boolean;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  photoCountMin?: number;

  @ApiPropertyOptional({ enum: InspectionItemStatus, isArray: true })
  @IsOptional()
  @IsArray()
  @IsEnum(InspectionItemStatus, { each: true })
  allowedStatuses?: InspectionItemStatus[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  guidance?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @IsInt()
  @Min(0)
  weight?: number;

  @ApiPropertyOptional({ type: [TemplateSubItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TemplateSubItemDto)
  subItems?: TemplateSubItemDto[];
}

export class TemplateSectionDto {
  @ApiProperty()
  @IsString()
  id!: string;

  @ApiProperty()
  @IsString()
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  icon?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @IsInt()
  @Min(0)
  weight?: number;

  @ApiProperty({ type: [TemplateItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => TemplateItemDto)
  items!: TemplateItemDto[];
}

export class TemplateStructureDto {
  @ApiProperty({ type: [TemplateSectionDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => TemplateSectionDto)
  sections!: TemplateSectionDto[];
}

export class CreateInspectionTemplateDto {
  @ApiProperty({ example: 'Used Car - Comprehensive' })
  @IsString()
  @MinLength(3)
  name!: string;

  @ApiProperty({ example: 'used-car-comprehensive' })
  @IsString()
  @MinLength(3)
  slug!: string;

  @ApiProperty({ enum: ServiceType })
  @IsEnum(ServiceType)
  serviceType!: ServiceType;

  @ApiPropertyOptional({
    enum: TemplateVehicleCategory,
    default: TemplateVehicleCategory.ALL,
  })
  @IsOptional()
  @IsEnum(TemplateVehicleCategory)
  vehicleCategory?: TemplateVehicleCategory;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @ApiProperty({ type: TemplateStructureDto })
  @ValidateNested()
  @Type(() => TemplateStructureDto)
  structure!: TemplateStructureDto;
}
