import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, ValidateNested } from 'class-validator';
import { SaveInspectionResponseDto } from './save-inspection-response.dto';

// Accepts a batch so a mobile PWA's autosave tick can push every item
// touched since the last successful sync in one call, including catching
// up after a stretch of offline editing.
export class SaveInspectionResponsesDto {
  @ApiProperty({ type: [SaveInspectionResponseDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SaveInspectionResponseDto)
  responses!: SaveInspectionResponseDto[];
}
