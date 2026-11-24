import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    example: 'jane@example.com',
    description: 'Email or +91 phone number',
  })
  @IsString()
  @IsNotEmpty()
  emailOrPhone!: string;

  @ApiProperty({ example: 'S3curePass1' })
  @IsString()
  @IsNotEmpty()
  password!: string;
}
