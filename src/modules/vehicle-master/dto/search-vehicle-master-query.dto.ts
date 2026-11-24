import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class SearchVehicleMasterQueryDto {
  @ApiProperty({ example: 'swift' })
  @IsString()
  @MinLength(1)
  query!: string;
}
