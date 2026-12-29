import { inject } from 'vitest';
import type { Env } from '../src/config/env.js';

export const appOrigin = 'http://localhost:3000';

export function testEnv(overrides: Partial<Env> = {}): Env {
  return {
    DATABASE_URL: inject('databaseUrl'),
    REDIS_URL: inject('redisUrl'),
    APP_URL: appOrigin,
    PORT: 4000,
    ...overrides,
  };
}
