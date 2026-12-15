import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  Equals,
  IsDateString,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Gender } from '../../../common/enums/gender.enum';
import {
  PHONE_REGEX,
  PHONE_REGEX_MESSAGE,
} from '../../../common/constants/password.constants';
import { INSPECTOR_DOCUMENT_KEY_REGEX } from '../../uploads/dto/document-key-query.dto';

const KEY_MESSAGE = 'must be an uploaded inspector document key';

export class InspectorCertificationDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  issuingAuthority?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  issueDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  expiryDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(INSPECTOR_DOCUMENT_KEY_REGEX, { message: KEY_MESSAGE })
  fileKey?: string;
}

export class InspectorDocumentsDto {
  @ApiProperty()
  @Matches(INSPECTOR_DOCUMENT_KEY_REGEX, { message: KEY_MESSAGE })
  aadhaar!: string;

  @ApiProperty()
  @Matches(INSPECTOR_DOCUMENT_KEY_REGEX, { message: KEY_MESSAGE })
  panCard!: string;

  @ApiProperty()
  @Matches(INSPECTOR_DOCUMENT_KEY_REGEX, { message: KEY_MESSAGE })
  drivingLicense!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(INSPECTOR_DOCUMENT_KEY_REGEX, { message: KEY_MESSAGE })
  policeVerification?: string;
}

export class InspectorBankDetailsDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  accountHolderName!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  bankName!: string;

  @ApiProperty()
  @Matches(/^\d{9,18}$/, { message: 'Account number must be 9–18 digits' })
  accountNumber!: string;

  @ApiProperty()
  @Matches(/^[A-Z]{4}0[A-Z0-9]{6}$/, { message: 'Enter a valid IFSC code' })
  ifscCode!: string;

  @ApiProperty({ enum: ['savings', 'current'] })
  @IsIn(['savings', 'current'])
  accountType!: 'savings' | 'current';

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/, {
    message: 'Enter a valid UPI ID (e.g. name@bank)',
  })
  upiId?: string;
}

export class AdminCreateInspectorDto {
  // Step 1 — personal
  @ApiProperty()
  @Matches(INSPECTOR_DOCUMENT_KEY_REGEX, { message: KEY_MESSAGE })
  profilePhotoKey!: string;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  fullName!: string;

  @ApiProperty()
  @IsDateString()
  dateOfBirth!: string;

  @ApiProperty({ enum: Gender })
  @IsEnum(Gender)
  gender!: Gender;

  @ApiProperty({ example: '+919876543210' })
  @Matches(PHONE_REGEX, { message: PHONE_REGEX_MESSAGE })
  phone!: string;

  @ApiProperty()
  @IsEmail()
  email!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  alternatePhone?: string;

  @ApiProperty()
  @IsString()
  @MinLength(5)
  @MaxLength(200)
  addressLine1!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  addressLine2?: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  city!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  state!: string;

  @ApiProperty()
  @Matches(/^\d{6}$/, { message: 'Enter a valid 6-digit pincode' })
  pincode!: string;

  // Step 2 — professional
  @ApiProperty()
  @IsInt()
  @Min(0)
  @Max(50)
  experienceYears!: number;

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  specializations!: string[];

  @ApiProperty({ type: [InspectorCertificationDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InspectorCertificationDto)
  certifications!: InspectorCertificationDto[];

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  languages!: string[];

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  assignedCities!: string[];

  @ApiProperty()
  @IsInt()
  @Min(5)
  @Max(50)
  serviceRadiusKm!: number;

  @ApiProperty({ example: { 'Morning-Mon': true } })
  @IsObject()
  availability!: Record<string, boolean>;

  // Step 3 — documents
  @ApiProperty({ type: InspectorDocumentsDto })
  @ValidateNested()
  @Type(() => InspectorDocumentsDto)
  documents!: InspectorDocumentsDto;

  @ApiProperty({ enum: ['pending', 'in_progress', 'verified', 'rejected'] })
  @IsIn(['pending', 'in_progress', 'verified', 'rejected'])
  backgroundVerificationStatus!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  adminNotes?: string;

  // Step 4 — bank
  @ApiProperty({ type: InspectorBankDetailsDto })
  @ValidateNested()
  @Type(() => InspectorBankDetailsDto)
  bank!: InspectorBankDetailsDto;

  @ApiProperty()
  @Matches(INSPECTOR_DOCUMENT_KEY_REGEX, { message: KEY_MESSAGE })
  agreementKey!: string;

  // Agreement signed, background-check consent and bank details confirmed.
  @ApiProperty()
  @Equals(true, { message: 'All confirmations are required' })
  consentsConfirmed!: true;
}
