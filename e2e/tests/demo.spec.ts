import { AxeBuilder } from '@axe-core/playwright';
import type { FrameLocator, Page } from '@playwright/test';
import { expect, test } from './booking.js';

test.slow();

const frame = (page: Page, title: string) =>
  page.frameLocator(`iframe[title="${title}"]`);

/** Phones show one screen at a time. */
async function show(page: Page, name: 'Guest' | 'Staff' | 'Kitchen') {
  const tab = page.getByRole('tab', { name, exact: true });
  if (await tab.isVisible()) await tab.click();
}

async function openDemo(page: Page) {
  await page.goto('/demo');
  await page.getByRole('button', { name: 'Open the demo' }).click();
  await expect(page.getByRole('region', { name: 'Guide' })).toBeVisible();
}

async function order(guest: Page | FrameLocator) {
  await guest.getByRole('listitem').getByRole('button').first().click();
  const review = guest.getByRole('button', { name: 'Review the order' });
  if (await review.isVisible()) await review.click();
  await guest.getByRole('button', { name: 'Send to the kitchen' }).click();
  await expect(guest.getByText('The kitchen has your order')).toBeVisible();
}

/** The kitchen ignores a second press within 0.6 seconds. */
async function cook(kitchen: FrameLocator) {
  const step = (name: string) =>
    kitchen.getByRole('button', { name: `${name}: table 4, round 1` });
  await step('Start preparing').click();
  await expect(async () => {
    await step('Mark ready').click({ timeout: 1000 });
    await expect(step('Mark served')).toBeVisible({ timeout: 700 });
  }).toPass({ timeout: 10_000 });
}

/** Only the page itself, because every screen inside it is a document of its own. */
async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .options({ iframes: false })
    .analyze();
  expect(violations).toEqual([]);
}

test('a visitor completes the guide of the demo', async ({ page }) => {
  await openDemo(page);
  const guide = page.getByRole('region', { name: 'Guide' });
  const booking = frame(page, 'Reserve');

  await booking.getByRole('button', { name: 'Continue to time' }).click();
  await booking.getByRole('button', { name: 'Continue to tables' }).click();
  await booking.getByRole('button', { name: 'Show as list' }).click();
  await booking.locator('[data-list-table]:enabled').first().click();
  await booking
    .getByRole('button', { name: 'Continue to your details' })
    .click();
  await booking.getByRole('button', { name: /^Reserve table/ }).click();
  await expect(booking.getByText('Your table is reserved')).toBeVisible();

  await guide.getByRole('button', { name: 'To table 4' }).click();
  await show(page, 'Staff');
  await expect(
    frame(page, 'Staff').getByText('Kovács Anna').first(),
  ).toBeVisible();
  await show(page, 'Guest');
  await order(frame(page, 'At table 4'));
  await expectNoViolations(page);

  await expect(guide.getByText('is at the end of the kitchen’s')).toBeVisible();
  await show(page, 'Kitchen');
  await cook(frame(page, 'Kitchen'));
  await expect(guide.getByText('That’s one order')).toBeVisible();
  await show(page, 'Guest');
  await expect(
    frame(page, 'At table 4').getByText('Ready, on its way to you'),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Start over' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Start over' })
    .click();
  await expect(guide.getByText('reserve a table for today')).toBeVisible();
});

test('a guest orders by qr code and follows the order on the phone', async ({
  page,
  browser,
  baseURL,
  extraHTTPHeaders,
}) => {
  await openDemo(page);
  await show(page, 'Staff');
  const staff = frame(page, 'Staff');
  await staff.getByRole('option', { name: /^Table 4\b/ }).click();
  await staff.getByRole('button', { name: 'Order by phone' }).click();
  await expect(
    staff.getByRole('img', { name: 'QR code of the table' }),
  ).toBeVisible();
  const link = staff.getByRole('link', { name: 'Open on this device' });
  const address = (await link.getAttribute('href'))!;
  await staff.getByRole('button', { name: 'Close', exact: true }).click();

  const device = await browser.newContext({
    baseURL,
    extraHTTPHeaders,
    viewport: { width: 390, height: 844 },
  });
  const phone = await device.newPage();
  await phone.goto(address);
  await expect(phone.getByRole('heading', { name: 'Table 4' })).toBeVisible();
  await expect(phone.getByRole('listitem').first()).toBeVisible();
  await expectNoViolations(phone);
  await order(phone);
  await expectNoViolations(phone);
  await phone.reload();
  await expect(phone.getByRole('heading', { name: 'Table 4' })).toBeVisible();

  await show(page, 'Kitchen');
  await cook(frame(page, 'Kitchen'));
  await expect(phone.getByText('Ready, on its way to you')).toBeVisible();

  await show(page, 'Staff');
  await staff.getByRole('button', { name: 'Guests want to pay' }).click();
  await phone.getByRole('tab', { name: 'Menu' }).click();
  await expect(phone.getByText('You’ve asked for the bill')).toBeVisible();
  await staff.getByRole('link', { name: 'Cashier' }).click();
  await staff.getByRole('button', { name: /^Table 4\b/ }).click();
  await staff.getByRole('button', { name: 'Paid by card' }).click();
  await staff.getByRole('button', { name: 'Close the bill' }).click();
  await expect(phone.getByText('This code no longer works')).toBeVisible();
  await expectNoViolations(phone);
  await device.close();
});
