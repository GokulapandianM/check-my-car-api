import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsMongoId } from 'class-validator';

export class GetAvailableSlotsQueryDto {
  @ApiProperty({ example: '2026-02-20' })
  @IsDateString()
  date!: string;

  @ApiProperty()
  @IsMongoId()
  cityId!: string;
}
