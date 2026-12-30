import { PHASE_PRODUCTION_SERVER } from 'next/constants.js';
import { afterEach, expect, it, vi } from 'vitest';
import config from './next.config';

afterEach(() => vi.unstubAllEnvs());

const unknownFile = {
  source: '/:file([^/]+\\.[^/]+)',
  destination: '/en/:file',
};

it('sends root-level file names to the 404 page', async () => {
  vi.stubEnv('VERCEL', '1');
  const { rewrites } = config(PHASE_PRODUCTION_SERVER);
  await expect(rewrites?.()).resolves.toEqual([unknownFile]);
});

it('sends API requests to the API where Vercel does not', async () => {
  vi.stubEnv('VERCEL', undefined);
  vi.stubEnv('API_URL', 'http://api.test');
  const { rewrites } = config(PHASE_PRODUCTION_SERVER);
  await expect(rewrites?.()).resolves.toEqual([
    unknownFile,
    { source: '/api/:path*', destination: 'http://api.test/api/:path*' },
  ]);
});
