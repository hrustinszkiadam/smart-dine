import { AxeBuilder } from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { expect } from './booking.js';
import {
  cook,
  enterPin,
  press,
  staffPage,
  test,
  ticketButton,
} from './staff.js';

test.slow();

const isFree = /, Free, /;

async function seatWalkIn(page: Page) {
  const tables = page.getByRole('listbox', { name: 'Tables on the floor' });
  const table = tables.getByRole('option', { name: isFree }).first();
  const label = /^Table (\w+)/.exec((await table.getAttribute('aria-label'))!)!;
  await table.click();
  await page.getByRole('button', { name: /^Seat \d guests?$/ }).click();
  await expect(page.getByRole('button', { name: 'Take order' })).toBeVisible();
  return label[1]!;
}

/** Only phones show the menu and the order one after the other. */
async function reviewOrder(dialog: Locator) {
  const review = dialog.getByRole('button', { name: 'Review the order' });
  if (await review.isVisible()) await review.click();
}

async function fillOrder(page: Page, open: string) {
  const dialog = page.getByRole('dialog');
  await press(page.getByRole('button', { name: open }), dialog);
  const dish = dialog
    .getByRole('listitem')
    .getByRole('button')
    .and(page.locator(':enabled'))
    .first();
  await dish.click();
  await dish.click();
  await reviewOrder(dialog);
  await dialog.getByLabel('Note for the kitchen').fill('no onions');
}

async function order(page: Page, open: string) {
  await fillOrder(page, open);
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Send to the kitchen' }).click();
  await expect(dialog).toBeHidden();
}

async function payByCard(page: Page, label: string) {
  await page.getByRole('link', { name: 'Cashier' }).click();
  await page
    .getByRole('button', { name: new RegExp(`^Table ${label}\\b`) })
    .click();
  await expectNoViolations(page);
  await page.getByRole('button', { name: 'Paid by card' }).click();
  await page.getByRole('button', { name: 'Close the bill' }).click();
  await expect(page.getByRole('heading', { name: 'Open bills' })).toBeFocused();
}

/** Going offline leaves a websocket that is already open alone, so this closes it too. */
async function closeSocketsWhenOffline(page: Page) {
  await page.addInitScript(() => {
    const open: WebSocket[] = [];
    window.WebSocket = class extends WebSocket {
      constructor(...parameters: ConstructorParameters<typeof WebSocket>) {
        super(...parameters);
        open.push(this);
      }
    };
    window.addEventListener('offline', () => {
      for (const socket of open.splice(0)) socket.close();
    });
  });
}

/** Notes which way tickets move, because a movement is over before a test could look. */
async function noteTicketMotion(page: Page) {
  await page.addInitScript(() => {
    const motion: string[] = [];
    Object.assign(window, { motion });
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (keyframes, options) {
      const [first] = keyframes as Keyframe[];
      const isTicket = this.matches('[data-ticket]');
      if (first?.translate) motion.push(isTicket ? 'moves in' : 'leaves');
      return animate.call(this, keyframes, options);
    };
  });
  return () =>
    page.evaluate(() => (window as unknown as { motion: string[] }).motion);
}

/** Why the plan's tables skip one rule is in docs/decisions.md. */
async function expectNoViolations(page: Page) {
  const rule = 'label-content-name-mismatch';
  const everything = await new AxeBuilder({ page })
    .disableRules(rule)
    .analyze();
  const names = await new AxeBuilder({ page })
    .withRules(rule)
    .exclude('[data-table]')
    .analyze();
  expect([...everything.violations, ...names.violations]).toEqual([]);
}

test('the kitchen gets an order that was sent while it had no connection', async ({
  page,
  kiosk,
}) => {
  await page.goto(staffPage('floor'));
  await enterPin(page, kiosk.pin);
  await expect(page.getByText(kiosk.employee)).toBeVisible();
  await expect(page.getByText('Live', { exact: true })).toBeVisible();
  const label = await seatWalkIn(page);

  const kitchen = await kiosk.openDevice();
  await closeSocketsWhenOffline(kitchen);
  const ticketMotion = await noteTicketMotion(kitchen);
  await kitchen.goto(staffPage('kitchen'));
  await enterPin(kitchen, kiosk.pin);
  await expect(kitchen.getByText('Connected', { exact: true })).toBeVisible();
  const ticket = (step: string, round: number) =>
    ticketButton(kitchen, step, label, round);

  expect(await ticketMotion()).toEqual([]);
  await order(page, 'Take order');
  await expect(ticket('Start preparing', 1)).toBeVisible();
  expect(await ticketMotion()).toContain('moves in');

  await kitchen.context().setOffline(true);
  const warning = kitchen.getByText('No connection. This screen may be');
  await expect(warning).toBeVisible();
  await fillOrder(page, 'Take another order');
  await page.keyboard.press('Escape');
  // An order that isn't sent yet survives a look at another view
  await page.getByRole('link', { name: 'Cashier' }).click();
  await expect(page.getByRole('heading', { name: 'Open bills' })).toBeVisible();
  await page.getByRole('link', { name: 'Floor' }).click();
  await page
    .getByRole('option', { name: new RegExp(`^Table ${label},`) })
    .click();
  const pad = page.getByRole('dialog');
  await press(page.getByRole('button', { name: 'Take another order' }), pad);
  await reviewOrder(pad);
  await expect(pad.getByLabel('Note for the kitchen')).toHaveValue('no onions');
  await pad.getByRole('button', { name: 'Send to the kitchen' }).click();
  await expect(pad).toBeHidden();
  await expect(page.getByText('Round 2 is in the kitchen.')).toBeVisible();
  await expect(ticket('Start preparing', 2)).toBeHidden();

  await kitchen.context().setOffline(false);
  await expect(ticket('Start preparing', 2)).toBeVisible({ timeout: 20_000 });
  await expect(warning).toBeHidden();
  await expectNoViolations(kitchen);

  await ticket('Start preparing', 1).click();
  await kitchen.getByRole('button', { name: `Undo table ${label}` }).click();
  await expect(ticket('Start preparing', 1)).toBeVisible();
  for (const round of [1, 2]) await cook(kitchen, label, round);
  await expect.poll(ticketMotion, { timeout: 15_000 }).toContain('leaves');
  await expect(page.getByText(/^Served/)).toHaveCount(2);
  await expectNoViolations(page);

  await page.getByRole('button', { name: 'Guests want to pay' }).click();
  await payByCard(page, label);
});

test('a kiosk works only for the person with the PIN', async ({
  page,
  kiosk,
}) => {
  await page.goto(staffPage('floor'));
  await expect(page.getByText('Enter your PIN')).toBeVisible();
  await expectNoViolations(page);
  const wrong = String((Number(kiosk.pin) + 1) % 10_000).padStart(4, '0');
  await enterPin(page, wrong);
  await expect(page.getByText('That PIN isn’t right')).toBeVisible();

  await page.keyboard.type(kiosk.pin);
  await page.getByRole('button', { name: /^Lock, Teszt Elek/ }).click();
  await expect(page.getByText('Enter your PIN')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Enter your PIN')).toBeVisible();
});

test('a stranger sees no staff screen', async ({ page }) => {
  await page.goto(staffPage('floor'));
  await expect(
    page.getByRole('heading', { name: 'For the restaurant’s staff' }),
  ).toBeVisible();
});

test('an order whose answer got lost is cooked once', async ({
  page,
  kiosk,
}) => {
  await page.goto(staffPage('floor'));
  await enterPin(page, kiosk.pin);
  const label = await seatWalkIn(page);

  let isLost = true;
  await page.route('**/tickets', async (route) => {
    const response = await route.fetch();
    if (isLost) return route.abort();
    return route.fulfill({ response });
  });
  const dialog = page.getByRole('dialog');
  await fillOrder(page, 'Take order');
  await dialog.getByRole('button', { name: 'Send to the kitchen' }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();

  isLost = false;
  await press(
    page.getByRole('button', { name: /^Take (another )?order$/ }),
    dialog,
  );
  await reviewOrder(dialog);
  await dialog.getByRole('button', { name: 'Send to the kitchen' }).click();
  await expect(page.getByText('Round 1 is in the kitchen.')).toBeVisible();
  await expect(page.getByText(/^Queued/)).toHaveCount(1);

  const kitchen = await kiosk.openDevice();
  await kitchen.goto(staffPage('kitchen'));
  await enterPin(kitchen, kiosk.pin);
  await expect(
    ticketButton(kitchen, 'Start preparing', label, 1),
  ).toBeVisible();
  await cook(kitchen, label, 1);
  await expect(page.getByText(/^Served/)).toHaveCount(1);
  await page.getByRole('button', { name: 'Guests want to pay' }).click();
  await payByCard(page, label);
});

test('a guest orders by qr code and follows the order on the phone', async ({
  page,
  kiosk,
  browser,
  baseURL,
  extraHTTPHeaders,
}) => {
  await page.goto(staffPage('floor'));
  await enterPin(page, kiosk.pin);
  const label = await seatWalkIn(page);
  await page.getByRole('button', { name: 'Order by phone' }).click();
  await expect(
    page.getByRole('img', { name: 'QR code of the table' }),
  ).toBeVisible();
  const link = page.getByRole('link', { name: 'Open on this device' });
  const address = (await link.getAttribute('href'))!;
  await page.getByRole('button', { name: 'Close', exact: true }).click();

  const device = await browser.newContext({
    baseURL,
    extraHTTPHeaders,
    viewport: { width: 390, height: 844 },
  });
  const phone = await device.newPage();
  await phone.goto(address);
  const heading = phone.getByRole('heading', { name: `Table ${label}` });
  await expect(heading).toBeVisible();
  const dish = phone.getByRole('listitem').getByRole('button').first();
  await expect(dish).toBeVisible();
  await expectNoViolations(phone);
  await dish.click();
  await phone.getByRole('button', { name: 'Review the order' }).click();
  await phone.getByRole('button', { name: 'Send to the kitchen' }).click();
  await expect(phone.getByText('The kitchen has your order')).toBeVisible();
  await expectNoViolations(phone);
  await phone.reload();
  await expect(heading).toBeVisible();

  const kitchen = await kiosk.openDevice();
  await kitchen.goto(staffPage('kitchen'));
  await enterPin(kitchen, kiosk.pin);
  const ticket = (step: string) => ticketButton(kitchen, step, label, 1);
  await press(ticket('Start preparing'), ticket('Mark ready'));
  await press(ticket('Mark ready'), ticket('Mark served'));
  await expect(phone.getByText('Ready, on its way to you')).toBeVisible();
  await press(ticket('Mark served'), ticket('Served'));

  await page.getByRole('button', { name: 'Guests want to pay' }).click();
  await phone.getByRole('tab', { name: 'Menu' }).click();
  await expect(phone.getByText('You’ve asked for the bill')).toBeVisible();
  await payByCard(page, label);
  await expect(phone.getByText('This code no longer works')).toBeVisible();
  await expectNoViolations(phone);
  await device.close();
});
