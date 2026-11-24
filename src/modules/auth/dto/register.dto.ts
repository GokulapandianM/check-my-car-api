import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { UserRole } from '../../../schemas/user.schema';
import {
  PASSWORD_REGEX,
  PASSWORD_REGEX_MESSAGE,
  PHONE_REGEX,
  PHONE_REGEX_MESSAGE,
} from '../../../common/constants/password.constants';

// Public self-registration may only claim customer/inspector — admin and
// super_admin accounts are provisioned via the seed script or an
// admin-only endpoint, never through this open endpoint (privilege
// escalation guard).
const SELF_REGISTERABLE_ROLES = [UserRole.CUSTOMER, UserRole.INSPECTOR];

export class RegisterDto {
  @ApiProperty({ example: 'jane@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: '+919876543210' })
  @Matches(PHONE_REGEX, { message: PHONE_REGEX_MESSAGE })
  phone!: string;

  @ApiProperty({ example: 'S3curePass1' })
  @MinLength(8)
  @Matches(PASSWORD_REGEX, { message: PASSWORD_REGEX_MESSAGE })
  password!: string;

  @ApiProperty({ example: 'Jane Doe' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  fullName!: string;

  @ApiPropertyOptional({
    enum: SELF_REGISTERABLE_ROLES,
    default: UserRole.CUSTOMER,
  })
  @IsOptional()
  @IsIn(SELF_REGISTERABLE_ROLES)
  role?: UserRole = UserRole.CUSTOMER;
}
