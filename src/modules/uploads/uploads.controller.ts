import {
  Controller,
  Delete,
  FileTypeValidator,
  Get,
  MaxFileSizeValidator,
  ParseFilePipe,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../schemas/user.schema';
import { UploadsService } from './uploads.service';
import { UploadFileQueryDto } from './dto/upload-file-query.dto';
import { FileKeyQueryDto } from './dto/file-key-query.dto';
import { UploadCategory } from '../../common/enums/upload-category.enum';
import { DocumentKeyQueryDto } from './dto/document-key-query.dto';

const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024; // 10MB — comfortably covers a phone-camera photo

@ApiTags('uploads')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @ApiOperation({ summary: 'Upload a file (image) to object storage' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @Post()
  @UseInterceptors(FileInterceptor('file'))
  async upload(
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: MAX_UPLOAD_SIZE_BYTES }),
          new FileTypeValidator({
            fileType: /^image\/(jpeg|png|webp|heic|heif)$/,
          }),
        ],
      }),
    )
    file: Express.Multer.File,
    @Query() query: UploadFileQueryDto,
  ) {
    return this.uploadsService.uploadFile(file, query.category);
  }

  @ApiOperation({
    summary:
      'Admin: upload an inspector onboarding document (image or PDF) to object storage',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @Post('document')
  @UseInterceptors(FileInterceptor('file'))
  async uploadDocument(
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: MAX_UPLOAD_SIZE_BYTES }),
          new FileTypeValidator({
            fileType: /^(image\/(jpeg|png|webp|heic|heif)|application\/pdf)$/,
          }),
        ],
      }),
    )
    file: Express.Multer.File,
  ) {
    return this.uploadsService.uploadFile(
      file,
      UploadCategory.INSPECTOR_DOCUMENT,
    );
  }

  @ApiOperation({
    summary: 'Admin: get a fresh presigned URL for an inspector document',
  })
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @Get('document-url')
  async getDocumentUrl(@Query() query: DocumentKeyQueryDto) {
    return { url: await this.uploadsService.getPresignedUrl(query.key) };
  }

  @ApiOperation({
    summary: 'Get a fresh presigned URL for an existing object key',
  })
  @Get('url')
  async getUrl(@Query() query: FileKeyQueryDto) {
    return { url: await this.uploadsService.getPresignedUrl(query.key) };
  }

  @ApiOperation({ summary: 'Delete an uploaded file' })
  @UseGuards(RolesGuard)
  @Roles(UserRole.INSPECTOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Delete()
  async remove(@Query() query: FileKeyQueryDto) {
    await this.uploadsService.deleteFile(query.key);
    return { deleted: true };
  }
}
