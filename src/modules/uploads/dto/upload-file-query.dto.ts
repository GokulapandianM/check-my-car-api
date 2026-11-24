import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { UploadCategory } from '../../../common/enums/upload-category.enum';

export class UploadFileQueryDto {
  @ApiPropertyOptional({ enum: UploadCategory, default: UploadCategory.MISC })
  @IsOptional()
  @IsEnum(UploadCategory)
  category?: UploadCategory;
}
