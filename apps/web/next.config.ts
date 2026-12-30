import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

export default function config(phase: string): NextConfig {
  const isDevelopment = phase === PHASE_DEVELOPMENT_SERVER;
  const rootEnvFile = join(process.cwd(), '../../.env');
  if (isDevelopment && existsSync(rootEnvFile)) {
    process.loadEnvFile(rootEnvFile);
  }

  return withNextIntl({
    agentRules: false,
    cacheComponents: true,
    partialPrefetching: true,
    images: { formats: ['image/avif', 'image/webp'] },
    experimental: { globalNotFound: true, agentUpgrade: false },
    async rewrites() {
      // A root-level file name would otherwise be read as a locale and get an empty 404 page.
      // These rewrites run after the files in public/, so real files are still served.
      const unknownFile = {
        source: '/:file([^/]+\\.[^/]+)',
        destination: '/en/:file',
      };
      // On Vercel, vercel.json sends /api to the API service
      if (process.env.VERCEL) return [unknownFile];
      const apiUrl = process.env.API_URL ?? 'http://localhost:4000';
      return [
        unknownFile,
        { source: '/api/:path*', destination: `${apiUrl}/api/:path*` },
      ];
    },
  });
}
