import type { Page } from '@playwright/test';
import { expect } from './booking.js';
import { test } from './staff.js';

async function openMenu(page: Page) {
  await page
    .getByRole('button', {
      name: /^(Preferences|Account and preferences|Menu)$/,
    })
    .click();
}

/** On a phone the navigation is part of the menu. */
async function findNavigation(page: Page) {
  const navigation = page.getByRole('navigation', { name: 'Main' });
  if (!(await navigation.isVisible())) await openMenu(page);
  return navigation;
}

test('only accounts with a restaurant see the link to their restaurants', async ({
  page,
  browser,
  baseURL,
  owner,
}) => {
  await page.goto('/about');
  const link = (await findNavigation(page)).getByRole('link', {
    name: 'My restaurants',
  });
  await link.click();
  await expect(
    page.getByRole('heading', { name: 'My restaurants', level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: /^Manage / })).toHaveAttribute(
    'href',
    `/manage/${owner.slug}/menu`,
  );
  await page.goto('/me/reservations');
  await expect(page.getByRole('heading', { name: 'Upcoming' })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Manage / })).toHaveCount(0);

  const stranger = await browser.newPage({ baseURL: baseURL! });
  const known = stranger.waitForResponse('**/api/v1/me');
  await stranger.goto('/about');
  await known;
  const navigation = await findNavigation(stranger);
  await expect(
    navigation.getByRole('link', { name: 'My reservations' }),
  ).toBeVisible();
  await expect(
    navigation.getByRole('link', { name: 'My restaurants' }),
  ).toHaveCount(0);
  await stranger.goto('/me/restaurants');
  await expect(stranger.getByText('Sign in with the account')).toBeVisible();
  await stranger.close();
});

test('the menu signs in and leads back to the same page', async ({ page }) => {
  await page.route('**/api/v1/me', (route) =>
    route.fulfill({
      json: {
        user: null,
        providers: ['google'],
        memberships: [],
        isAdmin: false,
      },
    }),
  );
  const asked = page.waitForRequest('**/api/auth/sign-in/social');
  await page.route('**/api/auth/sign-in/social', (route) =>
    route.fulfill({ status: 500 }),
  );
  await page.goto('/hu/restaurants?q=kanal');
  await page
    .getByRole('button', { name: /^(Fiók és beállítások|Menü)$/ })
    .click();
  await page.getByRole('button', { name: 'Folytatás ezzel: Google' }).click();
  expect((await asked).postDataJSON()).toEqual({
    provider: 'google',
    callbackURL: '/hu/restaurants?q=kanal',
    errorCallbackURL: '/hu/me/reservations',
  });
  await expect(
    page.getByRole('alert').filter({ hasText: 'Nem sikerült' }),
  ).toBeVisible();
});

for (const width of [375, 700, 768, 1280]) {
  test(`the menu button is at the right edge at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/about');
    const button = page.getByRole('button', {
      name: /^(Preferences|Account and preferences|Menu)$/,
    });
    const { x, width: size } = (await button.boundingBox())!;
    const pageMargin = 40;
    expect(width - x - size).toBeLessThanOrEqual(
      pageMargin + (width - Math.min(width, 1200)) / 2,
    );
  });
}
