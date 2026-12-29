import { expect, test, type Page } from '@playwright/test';

/** On a phone the preferences are part of the menu. */
async function choose(page: Page, name: string) {
  const option = page.getByRole('radio', { name });
  if (!(await option.isVisible())) {
    await page
      .getByRole('button', { name: /^(Preferences|Beállítások|Menu|Menü)$/ })
      .click();
  }
  await option.click();
}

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

    await choose(page, 'Dark');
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
    await choose(page, 'Dark');
    await choose(page, 'Magyar');

    await expect(page).toHaveURL(/\/hu\/?\?party=4$/);
    const html = page.locator('html');
    await expect(html).toHaveAttribute('lang', 'hu');
    await expect(html).toHaveAttribute('data-theme', 'dark');

    await page.goto('/');
    await expect(html).toHaveAttribute('lang', 'hu');

    await choose(page, 'English');
    await expect(html).toHaveAttribute('lang', 'en');
    await page.goto('/');
    await expect(html).toHaveAttribute('lang', 'en');
  });
});
