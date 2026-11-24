import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';

const MONGOOSE_CONNECTION_STATES: Record<number, string> = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    @InjectConnection() private readonly mongooseConnection: Connection,
  ) {}

  @Get()
  check() {
    return {
      status: 'ok',
      uptime: process.uptime(),
      database: {
        status:
          MONGOOSE_CONNECTION_STATES[this.mongooseConnection.readyState] ??
          'unknown',
      },
    };
  }
}
