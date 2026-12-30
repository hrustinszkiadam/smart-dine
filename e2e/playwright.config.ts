import { defineConfig, devices } from '@playwright/test';

const externalBaseUrl = process.env.E2E_BASE_URL;
const bypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
const isCi = Boolean(process.env.CI);

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  // Leaves most of a developer's machine alone
  workers: isCi ? undefined : 2,
  forbidOnly: isCi,
  retries: isCi ? 2 : 0,
  reporter: isCi ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: externalBaseUrl ?? 'http://localhost:3000',
    // The browser's language decides which locale "/" serves.
    locale: 'en-US',
    trace: 'retain-on-failure',
    ...(bypassSecret && {
      extraHTTPHeaders: { 'x-vercel-protection-bypass': bypassSecret },
    }),
  },
  projects: [
    { name: 'chromium-desktop', use: devices['Desktop Chrome'] },
    { name: 'chromium-phone', use: devices['Pixel 7'] },
    { name: 'webkit-desktop', use: devices['Desktop Safari'] },
    { name: 'webkit-phone', use: devices['iPhone 15'] },
  ],
  ...(!externalBaseUrl && {
    webServer: [
      {
        command: 'pnpm --filter @smartdine/api start',
        url: 'http://localhost:4000/api/health',
        reuseExistingServer: !isCi,
      },
      {
        command: 'pnpm --filter @smartdine/web start',
        url: 'http://localhost:3000',
        reuseExistingServer: !isCi,
        env: { API_URL: process.env.API_URL ?? 'http://localhost:4000' },
      },
    ],
  }),
});
