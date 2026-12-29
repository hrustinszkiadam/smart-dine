import { PHASE_PRODUCTION_SERVER } from 'next/constants.js';
import { expect, it } from 'vitest';
import config from './next.config';

it('sends root-level file names to the 404 page', async () => {
  const { rewrites } = config(PHASE_PRODUCTION_SERVER);
  await expect(rewrites?.()).resolves.toEqual([
    { source: '/:file([^/]+\\.[^/]+)', destination: '/en/:file' },
  ]);
});
