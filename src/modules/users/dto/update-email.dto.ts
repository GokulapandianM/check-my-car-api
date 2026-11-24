import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Length } from 'class-validator';

export class UpdateEmailDto {
  @ApiProperty({ example: 'new.email@example.com' })
  @IsEmail()
  newEmail!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(6, 6)
  otp!: string;
}
