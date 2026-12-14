import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';
import { InspectionItemStatus } from '../../../common/enums/inspection-item-status.enum';

export class SaveInspectionResponseDto {
  @ApiProperty()
  @IsString()
  sectionId!: string;

  @ApiProperty()
  @IsString()
  itemId!: string;

  @ApiPropertyOptional({ enum: InspectionItemStatus })
  @IsOptional()
  @IsEnum(InspectionItemStatus)
  status?: InspectionItemStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  numberValue?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  textValue?: string;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  subItemValues?: Record<string, string | number>;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  photoKeys?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  checkedAt?: string;
}
