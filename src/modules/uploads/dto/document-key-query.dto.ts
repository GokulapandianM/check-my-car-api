import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';

// Inspector identity documents (Aadhaar, PAN, licence…) are deliberately
// kept out of FileKeyQueryDto's pattern, so the any-authenticated-user
// /uploads/url endpoint can never mint a link to one — only the admin-only
// /uploads/document-url endpoint accepts this prefix.
export const INSPECTOR_DOCUMENT_KEY_REGEX =
  /^inspector-document\/[a-zA-Z0-9._-]+$/;

export class DocumentKeyQueryDto {
  @ApiProperty({
    example: 'inspector-document/3fa85f64-5717-4562-b3fc-2c963f66afa6.pdf',
  })
  @Matches(INSPECTOR_DOCUMENT_KEY_REGEX, {
    message: 'key must be a valid inspector document key',
  })
  key!: string;
}
