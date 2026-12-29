import { expect, test } from '@playwright/test';

for (const path of [
  '/',
  '/restaurants',
  '/r/fustos-kanal',
  '/hu/restaurants',
]) {
  test(`every photo on ${path} loads`, async ({ page }) => {
    await page.goto(path);
    const photos = page.getByRole('main').locator('img');
    await expect(photos).not.toHaveCount(0);
    for (const photo of await photos.all()) {
      await photo.scrollIntoViewIfNeeded();
      await expect(photo).toHaveJSProperty('complete', true);
      await expect(photo).not.toHaveJSProperty('naturalWidth', 0);
    }
  });
}
