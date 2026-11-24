import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsString } from 'class-validator';

export class RescheduleBookingDto {
  @ApiProperty({ example: '2026-02-22' })
  @IsDateString()
  date!: string;

  @ApiProperty({ example: '11:00' })
  @IsString()
  timeSlot!: string;
}
