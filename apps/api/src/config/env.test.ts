import { describe, expect, it } from 'vitest';
import { type Env, parseEnv, siteOrigins } from './env.js';

const valid = {
  DATABASE_URL: 'postgresql://user:password@localhost:5432/smartdine',
  REDIS_URL: 'redis://localhost:6379',
  APP_URL: 'http://localhost:3000',
  BETTER_AUTH_SECRET: 'x'.repeat(32),
};

function messageFor(source: Record<string, string>): string {
  try {
    parseEnv(source);
  } catch (error) {
    if (error instanceof Error) return error.message;
  }
  throw new Error('The environment was accepted.');
}

describe('parseEnv', () => {
  it('accepts a minimal environment and defaults the port', () => {
    expect(parseEnv(valid)).toEqual({
      ...valid,
      PORT: 4000,
      RESEND_API_URL: 'https://api.resend.com',
    });
  });

  it('names every missing variable', () => {
    const message = messageFor({});
    expect(message).toContain('DATABASE_URL is missing');
    expect(message).toContain('REDIS_URL is missing');
    expect(message).toContain('APP_URL is missing');
    expect(message).toContain('BETTER_AUTH_SECRET is missing');
  });

  it('names bad variables without showing their values', () => {
    const message = messageFor({
      ...valid,
      DATABASE_URL: 'mysql://root:hunter2@localhost/db',
      PORT: 'secret-port',
      VERCEL_ENV: 'secret-stage',
    });
    expect(message).toContain('DATABASE_URL');
    expect(message).toContain('PORT');
    expect(message).toContain('VERCEL_ENV');
    expect(message).not.toMatch(/hunter2|secret-/);
  });

  it('needs the cleanup secret in production only', () => {
    expect(messageFor({ ...valid, VERCEL_ENV: 'production' })).toContain(
      'CRON_SECRET is missing',
    );
    expect(parseEnv({ ...valid, VERCEL_ENV: 'preview' }).VERCEL_ENV).toBe(
      'preview',
    );
  });

  it.each(['sk_live_abc123', 'rk_live_abc123'])('refuses %s', (key) => {
    const message = messageFor({ ...valid, STRIPE_SECRET_KEY: key });
    expect(message).toContain('STRIPE_SECRET_KEY');
    expect(message).not.toContain('abc123');
  });

  it('accepts a test Stripe key and treats an empty one as unset', () => {
    expect(
      parseEnv({ ...valid, STRIPE_SECRET_KEY: 'sk_test_abc' }),
    ).toHaveProperty('STRIPE_SECRET_KEY', 'sk_test_abc');
    expect(parseEnv({ ...valid, STRIPE_SECRET_KEY: '' })).not.toHaveProperty(
      'STRIPE_SECRET_KEY',
    );
  });
});

describe('siteOrigins', () => {
  const hosts = {
    VERCEL_URL: 'smartdine-abc.vercel.app',
    VERCEL_BRANCH_URL: 'smartdine-git-x.vercel.app',
  };
  const origins = (changes: Partial<Env>) =>
    siteOrigins({ ...parseEnv(valid), ...hosts, ...changes });

  it('trusts only the main address in production', () => {
    expect(origins({ VERCEL_ENV: 'production' })).toEqual([
      'http://localhost:3000',
    ]);
  });

  it("trusts a preview's own addresses and not the main one", () => {
    expect(origins({ VERCEL_ENV: 'preview' })).toEqual([
      'https://smartdine-git-x.vercel.app',
      'https://smartdine-abc.vercel.app',
    ]);
  });
});
