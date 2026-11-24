import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';

// The object key includes a "/" (category folder + filename), which Express
// route params can't match cleanly — so key-based lookups take it as a query
// param instead of a path segment. The pattern pins the key to exactly the
// shape the upload endpoint generates (known category prefix + safe
// filename chars), so this can't be used to probe or delete arbitrary keys.
export class FileKeyQueryDto {
  @ApiProperty({
    example: 'inspection-photo/3fa85f64-5717-4562-b3fc-2c963f66afa6.jpg',
  })
  @Matches(/^(inspection-photo|report|misc)\/[a-zA-Z0-9._-]+$/, {
    message: 'key must be a valid upload object key',
  })
  key!: string;
}
