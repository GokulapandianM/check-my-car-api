import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, Matches } from 'class-validator';
import {
  PHONE_REGEX,
  PHONE_REGEX_MESSAGE,
} from '../../../common/constants/password.constants';

export class UpdatePhoneDto {
  @ApiProperty({ example: '+919876500099' })
  @Matches(PHONE_REGEX, { message: PHONE_REGEX_MESSAGE })
  newPhone!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(6, 6)
  otp!: string;
}
