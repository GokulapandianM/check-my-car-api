import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_CLIENT } from './redis.provider';

// Nest calls onModuleDestroy on any provider that implements it, but a
// plain useFactory-returned ioredis client has no such method itself —
// without this, app.close() (e.g. in the seed script) never actually
// releases the TCP connection and the process hangs forever.
@Injectable()
export class RedisConnectionCloser implements OnModuleDestroy {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit();
  }
}
