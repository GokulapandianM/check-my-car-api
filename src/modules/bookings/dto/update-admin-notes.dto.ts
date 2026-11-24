import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

export class UpdateAdminNotesDto {
  @ApiProperty()
  @IsString()
  @MaxLength(1000)
  adminNotes!: string;
}
