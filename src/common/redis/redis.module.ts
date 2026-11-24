import { Module } from '@nestjs/common';
import { redisClientProvider } from './redis.provider';
import { RedisThrottlerStorage } from './redis-throttler-storage.service';
import { RedisConnectionCloser } from './redis-connection-closer';

// General-purpose Redis client for direct key/value commands (OTP,
// refresh-token sessions, rate-limit counters) — distinct from BullMQ's
// own internal Redis connection, which only carries job-queue traffic.
@Module({
  providers: [
    redisClientProvider,
    RedisThrottlerStorage,
    RedisConnectionCloser,
  ],
  exports: [redisClientProvider, RedisThrottlerStorage],
})
export class RedisModule {}
