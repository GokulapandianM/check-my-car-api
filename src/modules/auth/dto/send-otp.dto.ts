import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { OtpPurpose } from '../../../common/enums/otp-purpose.enum';

export class SendOtpDto {
  @ApiProperty({
    example: 'jane@example.com',
    description: 'Email or +91 phone number to send the OTP to',
  })
  @IsString()
  @IsNotEmpty()
  emailOrPhone!: string;

  @ApiProperty({ enum: OtpPurpose, example: OtpPurpose.LOGIN })
  @IsEnum(OtpPurpose)
  purpose!: OtpPurpose;
}
