import type { Page } from '@playwright/test';
import {
  chooseAnyTable,
  chooseQuietTime,
  continueToDetails,
  deleteGuest,
  expect,
  expectAccessible,
  fillDetails,
  guest,
} from './booking.js';
import { cook, enterPin, staffPage, test } from './staff.js';

test.slow();
test.skip(
  Boolean(process.env.E2E_BASE_URL),
  'Payments and emails need the stand-ins, which only run beside a local site',
);

const confirmed = { name: 'Your reservation is confirmed' };

/** Emails leave with the outbox, a moment after the answer. */
async function expectEmail(page: Page, address: string, subject: RegExp) {
  await expect(async () => {
    const answer = await page.request.get('http://localhost:4010/emails');
    const emails: { to: string[]; subject: string }[] = await answer.json();
    const own = emails.filter(({ to }) => to.includes(address));
    expect(own.map((email) => email.subject).join('\n')).toMatch(subject);
  }).toPass({ timeout: 10_000 });
}

const emailOf = (name: string) => `${name}-${crypto.randomUUID()}@example.com`;

test('a guest pays a deposit, cancels and gets it back', async ({ page }) => {
  const email = emailOf('deposit');
  await page.goto('/r/kajla-villa/book');
  await chooseQuietTime(page);
  await chooseAnyTable(page);
  await continueToDetails(page);
  await fillDetails(page);
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await expect(page.getByText('no real money moves')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: /^Pay the .+ deposit$/ }).click();

  await page.getByRole('link', { name: 'Go back' }).click();
  await expect(
    page.getByRole('heading', { name: 'This table is held for you' }),
  ).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: /^Pay the .+ deposit$/ }).click();
  await page.getByRole('button', { name: 'Pay' }).click();

  await expect(page.getByRole('heading', confirmed)).toBeVisible();
  await expect(page.getByText(/^Deposit of .+ paid$/)).toBeVisible();
  await expectAccessible(page);
  await expectEmail(page, email, /Kajla Villa/);

  await page.getByRole('button', { name: 'Cancel the reservation' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('You get your deposit of')).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel the reservation' }).click();
  await expect(
    page.getByRole('heading', { name: 'This reservation is canceled' }),
  ).toBeVisible();
  await expect(page.getByText(/^Deposit of .+ returned$/)).toBeVisible();
});

test('a guest pays the bill by phone and the table becomes free', async ({
  page,
  kiosk,
  browser,
  baseURL,
  extraHTTPHeaders,
}) => {
  await page.goto(staffPage('floor'));
  await enterPin(page, kiosk.pin);
  const tables = page.getByRole('listbox', { name: 'Tables on the floor' });
  const free = tables.getByRole('option', { name: /, Free, / }).first();
  const label = /^Table (\w+)/.exec(
    (await free.getAttribute('aria-label'))!,
  )![1]!;
  await free.click();
  await page.getByRole('button', { name: /^Seat \d guests?$/ }).click();
  await page.getByRole('button', { name: 'Order by phone' }).click();
  const address = await page
    .getByRole('link', { name: 'Open on this device' })
    .getAttribute('href');
  await page.getByRole('button', { name: 'Close', exact: true }).click();

  const device = await browser.newContext({
    baseURL,
    extraHTTPHeaders,
    locale: 'en-US',
    viewport: { width: 390, height: 844 },
  });
  const phone = await device.newPage();
  await phone.goto(address!);
  await phone.getByRole('listitem').getByRole('button').first().click();
  await phone.getByRole('button', { name: 'Review the order' }).click();
  await phone.getByRole('button', { name: 'Send to the kitchen' }).click();
  await expect(phone.getByText('The kitchen has your order')).toBeVisible();
  await expectAccessible(phone);

  const kitchen = await kiosk.openDevice();
  await kitchen.goto(staffPage('kitchen'));
  await enterPin(kitchen, kiosk.pin);
  await cook(kitchen, label, 1);

  await phone.getByRole('button', { name: /^Pay \D*\d/ }).click();
  await expect(
    phone.getByRole('heading', { name: 'Test payment' }),
  ).toBeVisible();
  await expect(
    page.getByText('The guests are paying on their phone.'),
  ).toBeVisible();
  await phone.getByRole('button', { name: 'Pay' }).click();
  await expect(phone.getByText('Paid. Thank you!')).toBeVisible();
  await expect(
    tables.getByRole('option', { name: new RegExp(`^Table ${label}, Free, `) }),
  ).toBeVisible();
  await device.close();
});

test('a guest on the waitlist gets the table that another one cancels', async ({
  page,
  browser,
  extraHTTPHeaders,
}) => {
  const email = emailOf('waitlist');
  // Only one table there has room for eight
  await page.goto('/r/setater-9/book?party=8');
  await chooseQuietTime(page);
  await chooseAnyTable(page);
  await continueToDetails(page);
  await fillDetails(page);
  await page.getByRole('button', { name: /^Reserve table/ }).click();
  const isBooked = page.getByRole('heading', {
    name: 'Your table is reserved',
  });
  await expect(isBooked).toBeVisible();
  const { items } = await (
    await page.request.get('/api/v1/me/reservations?when=upcoming')
  ).json();
  const startsAt = items[0].startsAt.replace('.000Z', 'Z');
  const day = startsAt.slice(0, 10);

  const second = await browser.newContext({
    extraHTTPHeaders,
    locale: 'en-US',
  });
  const other = await second.newPage();
  await other.goto(`/r/setater-9/book?party=8&date=${day}`);
  await other.getByRole('button', { name: 'Continue to time' }).click();
  await other.getByRole('button', { name: 'Join the waitlist' }).click();
  const dialog = other.getByRole('dialog');
  await dialog.getByLabel('From').selectOption(startsAt);
  await dialog.getByLabel('Until').selectOption(startsAt);
  await dialog.getByRole('textbox', { name: 'Name' }).fill(guest.name);
  await dialog.getByRole('textbox', { name: 'Email' }).fill(email);
  await dialog.getByRole('textbox', { name: 'Phone' }).fill(guest.phone);
  await expectAccessible(other);
  await dialog.getByRole('button', { name: 'Join the waitlist' }).click();
  await expect(other.getByText('You’re on the waitlist')).toBeVisible();

  await deleteGuest(page);
  await expectEmail(other, email, /Sétatér 9/);
  await other.goto('/me/reservations');
  await expect(other.getByRole('heading', { name: 'Waitlist' })).toBeVisible();
  await expectAccessible(other);
  await other.getByRole('link', { name: 'See the table' }).click();
  await other.getByRole('button', { name: 'Reserve this table' }).click();
  await expect(other.getByRole('heading', confirmed)).toBeVisible();
  await deleteGuest(other);
  await second.close();
});
