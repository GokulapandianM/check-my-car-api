import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import { Client } from 'minio';
import { MINIO_CLIENT } from './minio.provider';
import { UploadCategory } from '../../common/enums/upload-category.enum';

export interface UploadResult {
  key: string;
  url: string;
  bucket: string;
  size: number;
  mimetype: string;
  originalName: string;
}

const PRESIGNED_URL_EXPIRY_SECONDS = 60 * 60; // 1 hour — matches a typical mobile-PWA session length

@Injectable()
export class UploadsService implements OnModuleInit {
  private readonly logger = new Logger(UploadsService.name);
  private readonly bucket: string;

  constructor(
    @Inject(MINIO_CLIENT) private readonly minioClient: Client,
    private readonly configService: ConfigService,
  ) {
    this.bucket =
      this.configService.get<string>('minio.bucket') ?? 'checkmycar';
  }

  // Idempotent — safe to run on every app boot, including every hot reload
  // under `nest start --watch`.
  async onModuleInit(): Promise<void> {
    try {
      const exists = await this.minioClient.bucketExists(this.bucket);
      if (!exists) {
        await this.minioClient.makeBucket(this.bucket);
        this.logger.log(`Created MinIO bucket "${this.bucket}"`);
      }
    } catch (err) {
      // Don't crash app boot over object storage being unreachable — upload
      // endpoints will fail individually and surface a clear error instead.
      // A connection refusal surfaces as an AggregateError with an empty
      // top-level `.message` — `.code` is where the actual detail lives.
      const error = err as NodeJS.ErrnoException;
      const detail =
        [error.message, error.code ? `code=${error.code}` : '']
          .filter(Boolean)
          .join(' ') || String(err);
      this.logger.error(
        `Could not reach MinIO to ensure bucket "${this.bucket}" exists: ${detail}`,
      );
    }
  }

  async uploadFile(
    file: Express.Multer.File,
    category: UploadCategory = UploadCategory.MISC,
  ): Promise<UploadResult> {
    return this.uploadBuffer(
      file.buffer,
      file.originalname,
      file.mimetype,
      category,
    );
  }

  // Shared by the multipart upload endpoint above and server-generated
  // files (e.g. the PDF reports module) that never pass through
  // Express.Multer.File at all.
  async uploadBuffer(
    buffer: Buffer,
    originalName: string,
    mimetype: string,
    category: UploadCategory = UploadCategory.MISC,
  ): Promise<UploadResult> {
    const ext = extname(originalName).toLowerCase();
    const key = `${category}/${randomUUID()}${ext}`;

    await this.minioClient.putObject(this.bucket, key, buffer, buffer.length, {
      'Content-Type': mimetype,
    });

    const url = await this.getPresignedUrl(key);
    return {
      key,
      url,
      bucket: this.bucket,
      size: buffer.length,
      mimetype,
      originalName,
    };
  }

  // Presigned GET URLs expire, so any consumer that stored a key long-term
  // (e.g. an inspection document) should re-request a fresh URL at render
  // time rather than cache the one returned at upload time.
  async getPresignedUrl(
    key: string,
    expirySeconds: number = PRESIGNED_URL_EXPIRY_SECONDS,
  ): Promise<string> {
    return this.minioClient.presignedGetObject(this.bucket, key, expirySeconds);
  }

  async deleteFile(key: string): Promise<void> {
    await this.minioClient.removeObject(this.bucket, key);
  }
}
