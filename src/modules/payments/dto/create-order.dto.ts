import { ApiProperty } from '@nestjs/swagger';
import { IsMongoId } from 'class-validator';

export class CreateOrderDto {
  @ApiProperty()
  @IsMongoId()
  bookingId!: string;
}
