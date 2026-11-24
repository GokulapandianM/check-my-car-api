import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class DeleteProfileDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  password!: string;

  @ApiProperty({ example: 'No longer need the service' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}
