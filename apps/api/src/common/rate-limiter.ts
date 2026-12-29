import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { ENV, type Env, redisPrefix } from '../config/env.js';
import { describeError } from './describe-error.js';
import { REDIS } from './redis.module.js';

export interface RateLimit {
  max: number;
  seconds: number;
}

// One script, so that a counter can never be left without an expiry
const countScript = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return { count, redis.call('TTL', KEYS[1]) }
`;

@Injectable()
export class RateLimiter {
  private readonly logger = new Logger(RateLimiter.name);

  constructor(
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** The seconds to wait, or null when the request may go ahead. */
  async consume(key: string, { max, seconds }: RateLimit) {
    try {
      const [count, ttl] = (await this.redis.eval(
        countScript,
        1,
        `${redisPrefix(this.env)}:rate:${key}`,
        seconds,
      )) as [number, number];
      return count > max ? ttl : null;
    } catch (error) {
      // Booking matters more than counting: without Redis, requests go through unlimited
      this.logger.error('Rate limits are off', describeError(error));
      return null;
    }
  }
}
