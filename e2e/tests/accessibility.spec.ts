import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { inBothLanguages } from './pages.js';

const pages = [
  ...inBothLanguages,
  '/restaurants?q=nothing-matches-this',
  '/r/no-such-restaurant',
  '/r/fustos-kanal/book',
  '/me/reservations',
  '/me/restaurants',
];

for (const theme of ['light', 'dark'] as const) {
  test.describe(`in the ${theme} theme`, () => {
    test.use({ colorScheme: theme });

    for (const path of pages) {
      test(`${path} has no accessibility violations`, async ({ page }) => {
        await page.goto(path);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations).toEqual([]);
      });
    }
  });
}
