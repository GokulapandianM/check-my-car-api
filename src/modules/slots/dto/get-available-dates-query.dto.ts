import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsMongoId } from 'class-validator';

export class GetAvailableDatesQueryDto {
  @ApiProperty()
  @IsMongoId()
  cityId!: string;

  @ApiProperty({ example: '2026-02-15' })
  @IsDateString()
  from!: string;

  @ApiProperty({ example: '2026-02-28' })
  @IsDateString()
  to!: string;
}
