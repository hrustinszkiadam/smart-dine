import { randomInt } from 'node:crypto';
import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect } from './booking.js';
import { test } from './staff.js';

const save = (page: Page) =>
  page.getByRole('button', { name: 'Save', exact: true });

/** Other tests change the same restaurant at the same time, so each one works on something of its own. */
const unique = () => String(randomInt(100_000, 1_000_000));

test('an owner changes a price, and guests see it right away', async ({
  page,
  owner: { slug },
}) => {
  const name = `Próbatál ${unique()}`;
  await page.goto(`/manage/${slug}/menu`);
  await page
    .getByRole('button', { name: /^Add a dish to/ })
    .first()
    .click();
  await page.getByLabel('Name in Hungarian').fill(name);
  await page.getByLabel('Price (HUF)').fill('3490');
  await save(page).click();

  const guest = await page.context().newPage();
  const price = guest
    .getByRole('listitem')
    .filter({ hasText: name })
    .getByText(/Ft|HUF/);
  const edit = page.getByRole('button', { name: `Edit ${name}` });
  await expect(edit).toBeVisible();
  await guest.goto(`/r/${slug}`);
  await expect(price).toHaveText(/3,490/);

  await edit.click();
  await page.getByLabel('Price (HUF)').fill('3,990');
  await save(page).click();
  await expect(page.getByText('Enter a whole number')).toBeVisible();
  await expect(page.getByLabel('Price (HUF)')).toBeFocused();
  await page.getByLabel('Price (HUF)').fill('3 990');
  await save(page).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await guest.reload();
  await expect(price).toHaveText(/3,990/);

  await page.goto(`/manage/${slug}/history`);
  await expect(
    page
      .getByRole('listitem')
      .filter({ hasText: `Changed ${name}` })
      .filter({ hasText: /3,490.*→.*3,990/ }),
  ).toBeVisible();

  await page.goto(`/manage/${slug}/menu`);
  await edit.click();
  await page.getByRole('button', { name: 'Remove dish' }).click();
  await page
    .getByRole('dialog', { name: 'Remove this dish?' })
    .getByRole('button', { name: 'Remove dish' })
    .click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(edit).toBeHidden();
  await guest.reload();
  await expect(guest.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(price).toHaveCount(0);
});

test('an owner adds a table with the keyboard and drags it', async ({
  page,
  owner: { slug },
}) => {
  const label = `T${unique()}`;
  await page.goto(`/manage/${slug}/tables`);
  await page.getByRole('button', { name: 'Add a table' }).press('Enter');
  await page.getByLabel('Number').fill(label);
  const table = page.getByRole('button', { name: `Table ${label}` });
  const position = page.getByText(new RegExp(`Table ${label}: \\d+ cm`));
  const readPosition = async () =>
    (await position.textContent())!.match(/\d+(?= cm)/g)!.map(Number);

  const [x, y] = await readPosition();
  await table.focus();
  await table.press('ArrowRight');
  await table.press('Shift+ArrowDown');
  expect(await readPosition()).toEqual([x! + 10, y! + 50]);
  await page.getByRole('button', { name: 'Undo' }).click();
  expect(await readPosition()).toEqual([x! + 10, y]);
  await page.getByRole('button', { name: 'Redo' }).click();

  await table.scrollIntoViewIfNeeded();
  const box = (await table.boundingBox())!;
  const middle = [box.x + box.width / 2, box.y + box.height / 2] as const;
  await page.mouse.move(...middle);
  await page.mouse.down();
  await page.mouse.move(middle[0] + 3, middle[1] + 3);
  expect(await readPosition()).toEqual([x! + 10, y! + 50]);
  await page.mouse.move(middle[0] + 30, middle[1], { steps: 5 });
  // Under the finger to the pixel, not on the grid
  const held = (await table.boundingBox())!;
  expect(held.x - box.x).toBeCloseTo(30, 0);
  await page.mouse.up();
  const [movedX, movedY] = await readPosition();
  expect(movedX).toBeGreaterThan(x! + 10);
  expect(movedX! % 10).toBe(0);
  expect(movedY).toBe(y! + 50);

  // Pressing a table on a plan that still moves stops the plan and leaves the table alone
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await table.dispatchEvent('pointerdown', { button: 0, pointerId: 7 });
  const stopped = await table.boundingBox();
  await page.waitForTimeout(200);
  expect(await table.boundingBox()).toEqual(stopped);
  await table.dispatchEvent('pointerup', { pointerId: 7 });
  expect(await readPosition()).toEqual([movedX, movedY]);

  await save(page).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.reload();
  await table.focus();
  expect(await readPosition()).toEqual([movedX, movedY]);

  await table.press('Delete');
  await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused();
  page.once('dialog', (question) => question.dismiss());
  await page.getByRole('link', { name: 'Reports' }).click();
  await expect(page).toHaveURL(/\/tables$/);
  await save(page).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await expect(table).toBeHidden();
});

test('an owner gives a PIN and takes it away', async ({
  page,
  owner: { slug },
}) => {
  const name = `Próba ${unique()}`;
  await page.goto(`/manage/${slug}/staff`);
  await expect(async () => {
    await page.getByRole('button', { name: 'Add a person' }).click();
    await page.getByLabel('Name', { exact: true }).fill(name);
    const pin = String(randomInt(10_000)).padStart(4, '0');
    await page.getByLabel('PIN', { exact: true }).fill(pin);
    await save(page).click();
    await expect(page.getByRole('dialog')).toBeHidden({ timeout: 3000 });
  }).toPass();
  await page.getByRole('button', { name: `Edit ${name}` }).click();
  await page.getByRole('button', { name: 'Take the PIN away' }).click();
  await page
    .getByRole('dialog', { name: `Take the PIN of ${name} away?` })
    .getByRole('button', { name: 'Take the PIN away' })
    .click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('button', { name: `Edit ${name}` })).toBeHidden();
  await expect(
    page.getByRole('heading', { name: 'People with a PIN' }),
  ).toBeFocused();
});

test('the owner sees no overlapping hours go through', async ({
  page,
  owner: { slug },
}) => {
  await page.goto(`/manage/${slug}/hours`);
  const add = page.getByRole('button', { name: 'Add hours on Monday' });
  await add.click();
  await add.click();
  const opens = page.getByLabel(/^Monday, opening time/);
  const closes = page.getByLabel(/^Monday, closing time/);
  const last = (await opens.count()) - 1;
  await opens.nth(last - 1).fill('10:00');
  await closes.nth(last - 1).fill('15:00');
  await opens.nth(last).fill('14:00');
  await closes.nth(last).fill('16:00');
  await expect(page.getByText('Two of these periods overlap.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save hours' })).toBeDisabled();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the owner's pages have no accessibility violations in the ${colorScheme} theme`, async ({
    page,
    owner: { slug, makeAdmin },
  }) => {
    test.slow();
    await makeAdmin();
    await page.emulateMedia({ colorScheme });
    const settings = ['menu', 'tables', 'hours', 'staff', 'reports', 'history'];
    for (const path of [
      ...settings.map((name) => `/manage/${slug}/${name}`),
      '/admin',
    ]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByText('Loading…')).toHaveCount(0);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect.soft(violations, path).toEqual([]);
      const isTooWide = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect.soft(isTooWide, `${path} scrolls sideways`).toBe(false);
    }
  });
}

test('staff accounts and strangers see none of it', async ({ page }) => {
  await page.goto('/manage/teglagyar/menu');
  await expect(
    page.getByRole('heading', { name: 'For the restaurant’s staff' }),
  ).toBeVisible();
  await page.goto('/admin');
  await expect(page.getByText('This page is only for')).toBeVisible();
});
