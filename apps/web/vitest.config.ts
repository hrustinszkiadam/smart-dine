import { defineConfig } from 'vitest/config';

export default defineConfig({
  oxc: { jsx: { runtime: 'automatic' } },
  resolve: { tsconfigPaths: true },
  test: {
    // next-intl imports "next/server" without an extension, which Node's ESM loader rejects
    server: { deps: { inline: ['next-intl'] } },
  },
});
