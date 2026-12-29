import { Logger } from '@nestjs/common';
import type { Database } from '@smartdine/db';
import { DrizzleQueryError } from 'drizzle-orm';
import type { Redis } from 'ioredis';
import { afterEach, expect, it, vi } from 'vitest';
import { HealthService } from './health.service.js';

afterEach(() => vi.restoreAllMocks());

it('logs the code of a failed check without values', async () => {
  const warn = vi.spyOn(Logger.prototype, 'warn').mockReturnValue();
  const cause = Object.assign(new Error('no user guest@example.com'), {
    code: '28P01',
  });
  const db = {
    execute: () =>
      Promise.reject(
        new DrizzleQueryError('SELECT 1', ['guest@example.com'], cause),
      ),
  } as unknown as Database;
  const redis = { ping: () => Promise.resolve('PONG') } as unknown as Redis;

  await new HealthService(db, redis).getReadiness();

  const log = warn.mock.calls.join('\n');
  expect(log).toContain('28P01');
  expect(log).not.toContain('guest@example.com');
});
