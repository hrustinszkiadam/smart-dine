import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import robots from './robots';

beforeEach(() => vi.stubEnv('APP_URL', 'https://example.test'));
afterEach(() => vi.unstubAllEnvs());

it.each(['preview', 'development', ''])(
  'keeps crawlers out when VERCEL_ENV is "%s"',
  (stage) => {
    vi.stubEnv('VERCEL_ENV', stage);
    expect(robots()).toEqual({ rules: { userAgent: '*', disallow: '/' } });
  },
);

it('opens production and points to the sitemap', () => {
  vi.stubEnv('VERCEL_ENV', 'production');
  expect(robots()).toEqual({
    rules: { userAgent: '*', allow: '/' },
    sitemap: 'https://example.test/sitemap.xml',
  });
});
