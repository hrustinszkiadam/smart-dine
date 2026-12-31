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
  await expect(
    page.getByRole('heading', { level: 3, name: 'Füstös Kanál' }),
  ).toBeVisible();
  await expect(page.getByText('Füstös Kanál, Budapest')).toBeVisible();
});

test('the first Tab stop jumps over the navigation', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'Safari skips links by default');
  await page.goto('/restaurants');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to the content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('#content')).toBeFocused();

  // The jump must not leave an address behind that the router can't return to
  await page.getByRole('link', { name: 'Füstös Kanál' }).first().click();
  await page.getByRole('link', { name: 'See the menu' }).click();
  await expect(page).toHaveURL(/#menu$/);
  await page.getByRole('link', { name: 'Restaurants' }).first().click();
  await expect(page).toHaveURL(/\/restaurants$/);
  await page.goBack();
  await expect(page).toHaveURL(/#menu$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Füstös Kanál',
  );
});
