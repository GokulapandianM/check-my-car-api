import { ApiProperty } from '@nestjs/swagger';
import { ArrayNotEmpty, IsArray, IsMongoId } from 'class-validator';

export class BulkAssignInspectorDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayNotEmpty()
  @IsMongoId({ each: true })
  bookingIds!: string[];

  @ApiProperty()
  @IsMongoId()
  inspectorId!: string;
}
