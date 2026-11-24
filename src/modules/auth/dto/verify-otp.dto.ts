import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsString, Length } from 'class-validator';
import { OtpPurpose } from '../../../common/enums/otp-purpose.enum';

export class VerifyOtpDto {
  @ApiProperty({ example: 'jane@example.com' })
  @IsString()
  @IsNotEmpty()
  emailOrPhone!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(6, 6)
  otp!: string;

  @ApiProperty({ enum: OtpPurpose, example: OtpPurpose.LOGIN })
  @IsEnum(OtpPurpose)
  purpose!: OtpPurpose;
}
