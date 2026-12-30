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

// The counter may have expired meanwhile, and must not come back without an expiry
const refundScript = `
if redis.call('EXISTS', KEYS[1]) == 1 then redis.call('DECR', KEYS[1]) end
`;

@Injectable()
export class RateLimiter {
  private readonly logger = new Logger(RateLimiter.name);

  constructor(
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Gives back a `consume` that turned out not to count. */
  async refund(key: string) {
    try {
      await this.redis.eval(refundScript, 1, this.nameOf(key));
    } catch (error) {
      this.logger.error('A rate limit is too strict', describeError(error));
    }
  }

  /** The seconds to wait, or null when the request may go ahead. */
  async consume(key: string, { max, seconds }: RateLimit) {
    try {
      const [count, ttl] = (await this.redis.eval(
        countScript,
        1,
        this.nameOf(key),
        seconds,
      )) as [number, number];
      return count > max ? ttl : null;
    } catch (error) {
      // Booking matters more than counting: without Redis, requests go through unlimited
      this.logger.error('Rate limits are off', describeError(error));
      return null;
    }
  }

  private nameOf(key: string) {
    return `${redisPrefix(this.env)}:rate:${key}`;
  }
}
