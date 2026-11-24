import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class AdminUpdateUserStatusDto {
  @ApiProperty()
  @IsBoolean()
  isActive!: boolean;

  @ApiProperty({ example: 'Reported for fraudulent activity' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}
