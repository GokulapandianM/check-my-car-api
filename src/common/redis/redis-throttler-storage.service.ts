import { Inject, Injectable } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import Redis from 'ioredis';
import { REDIS_CLIENT } from './redis.provider';

interface StorageRecord {
  totalHits: number;
  timeToExpire: number;
  isBlocked: boolean;
  timeToBlockExpire: number;
}

// Redis-backed ThrottlerStorage so rate limits are shared across every
// instance of the API (the built-in ThrottlerStorageService is an
// in-memory Map, per-process — useless once this runs behind more than
// one node). Mirrors the in-memory implementation's exact semantics:
// count hits in a `ttl`-wide window; once the count exceeds `limit`,
// block for `blockDuration` and stop counting further hits until the
// block itself expires.
@Injectable()
export class RedisThrottlerStorage implements ThrottlerStorage {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<StorageRecord> {
    const hitsKey = `throttle:hits:${throttlerName}:${key}`;
    const blockKey = `throttle:block:${throttlerName}:${key}`;

    const blockPttl = await this.redis.pttl(blockKey);
    if (blockPttl > 0) {
      const [hits, hitsPttl] = await Promise.all([
        this.redis.get(hitsKey),
        this.redis.pttl(hitsKey),
      ]);
      return {
        totalHits: parseInt(hits ?? '0', 10),
        timeToExpire: Math.ceil(Math.max(hitsPttl, 0) / 1000),
        isBlocked: true,
        timeToBlockExpire: Math.ceil(blockPttl / 1000),
      };
    }

    const totalHits = await this.redis.incr(hitsKey);
    if (totalHits === 1) {
      await this.redis.pexpire(hitsKey, ttl);
    }
    const hitsPttl = await this.redis.pttl(hitsKey);
    const timeToExpire = Math.ceil(Math.max(hitsPttl, 0) / 1000);

    let isBlocked = false;
    let timeToBlockExpire = 0;
    if (totalHits > limit) {
      isBlocked = true;
      await this.redis.set(blockKey, '1', 'PX', blockDuration);
      timeToBlockExpire = Math.ceil(blockDuration / 1000);
    }

    return { totalHits, timeToExpire, isBlocked, timeToBlockExpire };
  }
}
