import {
  StreamableFile,
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface ApiResponse<T> {
  success: true;
  statusCode: number;
  message: string;
  data: T;
  timestamp: string;
}

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<
  T,
  ApiResponse<T> | StreamableFile
> {
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<ApiResponse<T> | StreamableFile> {
    const response = context.switchToHttp().getResponse();

    return next.handle().pipe(
      // File downloads (e.g. receipt PDFs) are sent as-is, not wrapped in
      // the JSON envelope.
      map((data) =>
        data instanceof StreamableFile
          ? data
          : {
              success: true,
              statusCode: response.statusCode,
              message: 'Success',
              data,
              timestamp: new Date().toISOString(),
            },
      ),
    );
  }
}
