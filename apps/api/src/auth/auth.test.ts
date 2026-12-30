import { Logger } from '@nestjs/common';
import { DrizzleQueryError } from 'drizzle-orm';
import { expect, it, vi } from 'vitest';
import { logSafely } from './auth.js';

it('logs failed queries without their values', () => {
  const log = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
  const error = new DrizzleQueryError(
    'select $1',
    ['guest@example.com'],
    new Error('guest@example.com'),
  );
  logSafely('error', 'Unable to create OAuth user', error);
  logSafely('error', error.message);

  const text = log.mock.calls.join('\n');
  expect(text).toContain('Unable to create OAuth user');
  expect(text).toContain('select $1');
  expect(text).not.toContain('guest@example.com');
  log.mockRestore();
});
