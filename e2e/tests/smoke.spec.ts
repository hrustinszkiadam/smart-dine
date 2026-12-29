import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('serves English at /', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('serves Hungarian at /hu', async ({ page }) => {
  await page.goto('/hu');
  await expect(page.locator('html')).toHaveAttribute('lang', 'hu');
});

test('answers the health check', async ({ request }) => {
  // A deployment routes /api to the API. The built web app on its own does not.
  const api = process.env.E2E_BASE_URL ? '' : 'http://localhost:4000';
  const response = await request.get(`${api}/api/health`);
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: 'ok' });
});

test('shows live data that the web server got from the API', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByText('Working', { exact: true })).toHaveCount(2);
});

test('has no accessibility violations on the home page', async ({ page }) => {
  await page.goto('/');
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});
