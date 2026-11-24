import { ApiProperty } from '@nestjs/swagger';
import { IsMongoId } from 'class-validator';

export class AssignInspectorDto {
  @ApiProperty()
  @IsMongoId()
  inspectorId!: string;
}
