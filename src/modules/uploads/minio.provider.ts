import { ConfigService } from '@nestjs/config';
import { Client } from 'minio';
import { Provider } from '@nestjs/common';

export const MINIO_CLIENT = 'MINIO_CLIENT';

export const minioClientProvider: Provider = {
  provide: MINIO_CLIENT,
  inject: [ConfigService],
  useFactory: (configService: ConfigService) =>
    new Client({
      endPoint: configService.get<string>('minio.endpoint') ?? 'localhost',
      port: configService.get<number>('minio.port') ?? 9000,
      useSSL: configService.get<boolean>('minio.useSSL') ?? false,
      accessKey: configService.get<string>('minio.accessKey') ?? '',
      secretKey: configService.get<string>('minio.secretKey') ?? '',
    }),
};
