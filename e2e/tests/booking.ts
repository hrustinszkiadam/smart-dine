import { randomInt } from 'node:crypto';
import { AxeBuilder } from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';

export const guest = {
  name: 'Kovács-Szentgyörgyi Bernadett',
  // A deployment really sends emails, and this inbox is made for tests
  email: process.env.E2E_BASE_URL
    ? 'delivered@resend.dev'
    : 'bernadett@example.com',
  phone: '+36 30 123 4567',
};

export const test = base.extend<{ forgetGuest: void }>({
  /** Guests are limited per address, and tests that run at once are different guests. */
  extraHTTPHeaders: async ({ extraHTTPHeaders }, use) => {
    await use({
      ...extraHTTPHeaders,
      'x-forwarded-for': `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
    });
  },
  forgetGuest: [
    async ({ page }, use) => {
      await use();
      await deleteGuest(page);
    },
    { auto: true },
  ],
});

/** Also cancels the guest's reservations, which frees the tables for the next run. */
export async function deleteGuest(page: Page) {
  await page.request.post('/api/auth/delete-user', {
    headers: { origin: new URL(page.url()).origin },
    data: {},
  });
}

export const pickRandom = <Item>(items: Item[]): Item =>
  items[randomInt(items.length)]!;

/** A day and a time that other tests are unlikely to want as well. */
export async function chooseQuietTime(page: Page) {
  const days = page.getByRole('radiogroup', { name: 'Day' }).getByRole('radio');
  await expect(days.first()).toBeVisible();
  const open = await days.and(page.locator(':enabled')).all();
  await pickRandom(open.slice(2)).click();
  await page.getByRole('button', { name: 'Continue to time' }).click();

  const times = page
    .getByRole('radiogroup', { name: 'Time' })
    .getByRole('radio')
    .and(page.locator(':enabled'));
  await expect(times.first()).toBeVisible();
  await pickRandom(await times.all()).click();
  await page.getByRole('button', { name: 'Continue to tables' }).click();
}

export async function chooseAnyTable(page: Page) {
  await page.getByRole('button', { name: 'Show as list' }).click();
  const tables = page.locator('[data-list-table]:enabled');
  await expect(tables.first()).toBeVisible();
  await pickRandom(await tables.all()).click();
  await expect(
    page.getByRole('button', { name: 'Continue to your details' }),
  ).toBeEnabled();
}

export const detailsForm = (page: Page) =>
  page.getByRole('textbox', { name: 'Name' });

export const takenNotice = (page: Page) =>
  page.getByRole('alert').filter({ hasText: 'Someone else' });

/** A deployment sees one address for all tests, so it may ask to slow down. */
export async function askForTable(page: Page) {
  await expect(async () => {
    await page
      .getByRole('button', { name: 'Continue to your details' })
      .click();
    await expect(detailsForm(page).or(takenNotice(page))).toBeVisible({
      timeout: 10_000,
    });
  }).toPass({ intervals: [15_000], timeout: 100_000 });
}

/** Another test may be faster. Its guest then takes one of the other offers. */
export async function continueToDetails(page: Page) {
  await askForTable(page);
  await expect(async () => {
    const offer = takenNotice(page).getByRole('button').first();
    if (await offer.isVisible()) await offer.click({ timeout: 1000 });
    await expect(detailsForm(page)).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 30_000 });
}

export async function fillDetails(page: Page) {
  await page.getByRole('textbox', { name: 'Name' }).fill(guest.name);
  await page.getByRole('textbox', { name: 'Email' }).fill(guest.email);
  await page.getByRole('textbox', { name: 'Phone' }).fill(guest.phone);
}

export async function expectAccessible(page: Page) {
  // A button that is still fading in has less contrast than it ends up with
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((animation) => !(animation instanceof CSSTransition)),
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
}

export { expect };
