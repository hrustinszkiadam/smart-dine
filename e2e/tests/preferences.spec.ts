import { expect, test } from '@playwright/test';

test('follows the device while no theme is chosen', async ({ page }) => {
  await page.goto('/');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test.describe('choices', () => {
  test.skip(
    ({ browserName, baseURL }) =>
      browserName === 'webkit' && baseURL!.startsWith('http:'),
    'WebKit stores Secure cookies only over HTTPS',
  );

  test('remembers the theme and applies it before anything is painted', async ({
    page,
  }) => {
    await page.goto('/');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'light');

    await page.getByRole('radio', { name: 'Dark' }).click();
    await expect(html).toHaveAttribute('data-theme', 'dark');

    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.dataset.themeAtParse =
          document.documentElement.dataset.theme;
      });
    });
    await page.reload();
    await expect(html).toHaveAttribute('data-theme-at-parse', 'dark');
  });

  test('switching the language keeps the query and the theme, and is remembered', async ({
    page,
  }) => {
    await page.goto('/?party=4');
    await page.getByRole('radio', { name: 'Dark' }).click();
    await page.getByRole('radio', { name: 'Magyar' }).click();

    await expect(page).toHaveURL(/\/hu\/?\?party=4$/);
    const html = page.locator('html');
    await expect(html).toHaveAttribute('lang', 'hu');
    await expect(html).toHaveAttribute('data-theme', 'dark');

    await page.goto('/');
    await expect(html).toHaveAttribute('lang', 'hu');

    await page.getByRole('radio', { name: 'English' }).click();
    await expect(html).toHaveAttribute('lang', 'en');
    await page.goto('/');
    await expect(html).toHaveAttribute('lang', 'en');
  });
});
