import { randomInt } from 'node:crypto';
import type { Browser, Locator, Page } from '@playwright/test';
import { createDatabase, schema } from '@smartdine/db';
import { eq } from 'drizzle-orm';
import { expect, test as base } from './booking.js';

const databaseUrl = process.env.DATABASE_URL;
const { employees, memberships, restaurants, users } = schema;

export const staffPage = (view: 'floor' | 'cashier' | 'kitchen') =>
  `/manage/fustos-kanal/${view}`;

interface Kiosk {
  employee: string;
  pin: string;
  /** Another device of the restaurant, signed in to the same account. */
  openDevice: () => Promise<Page>;
}

/** Signs the page in to an account that owns the restaurant. Only another owner could give it that. */
async function addOwner(page: Page, headers: { origin: string }, slug: string) {
  test.skip(!databaseUrl, 'needs the database behind the site');
  const database = createDatabase(databaseUrl!);
  const { db } = database;
  await page.request.post('/api/auth/sign-in/anonymous', { headers, data: {} });
  const { user } = await (await page.request.get('/api/v1/me')).json();
  const [restaurant] = await db
    .select({ id: restaurants.id })
    .from(restaurants)
    .where(eq(restaurants.slug, slug));
  const restaurantId = restaurant!.id;
  await db
    .insert(memberships)
    .values({ userId: user.id, restaurantId, role: 'owner' });
  return { database, restaurantId, userId: user.id as string };
}

interface Owner {
  slug: string;
  makeAdmin: () => Promise<unknown>;
}

/** With `kiosk` or `owner`, the page belongs to an account that runs the restaurant. */
export const test = base.extend<{ kiosk: Kiosk; owner: Owner }>({
  owner: async ({ page, baseURL }, use) => {
    const slug = 'teglagyar';
    const headers = { origin: baseURL! };
    const { database, userId } = await addOwner(page, headers, slug);
    await use({
      slug,
      makeAdmin: () =>
        database.db
          .update(users)
          .set({ isAdmin: true })
          .where(eq(users.id, userId)),
    });
    await database.close();
  },
  kiosk: async ({ page, browser, baseURL, extraHTTPHeaders }, use) => {
    const headers = { origin: baseURL! };
    const { database, restaurantId } = await addOwner(
      page,
      headers,
      'fustos-kanal',
    );
    const { db } = database;
    const pin = String(randomInt(10_000)).padStart(4, '0');
    const employee = `Teszt Elek ${pin}`;
    const added = await page.request.post(
      `/api/v1/restaurants/${restaurantId}/employees`,
      { headers, data: { name: employee, pin } },
    );
    expect(added.status()).toBe(201);
    const { id } = await added.json();

    const devices: Awaited<ReturnType<Browser['newContext']>>[] = [];
    await use({
      employee,
      pin,
      openDevice: async () => {
        const { cookies } = await page.context().storageState();
        const own = cookies.filter(({ name }) => !name.includes('kiosk'));
        const device = await browser.newContext({
          baseURL,
          extraHTTPHeaders,
          storageState: { cookies: own, origins: [] },
        });
        devices.push(device);
        return device.newPage();
      },
    });

    for (const device of devices) await device.close();
    await db
      .update(employees)
      .set({ deactivatedAt: new Date() })
      .where(eq(employees.id, id));
    await database.close();
  },
});

export async function enterPin(page: Page, pin: string) {
  await expect(page.getByText('Enter your PIN')).toBeVisible();
  for (const digit of pin) {
    await page.getByRole('button', { name: digit, exact: true }).click();
  }
}

/** Both screens ignore a second press within 0.6 seconds, which only a test is quick enough for. */
export async function press(button: Locator, result: Locator) {
  await expect(async () => {
    await button.click({ timeout: 1000 });
    await expect(result).toBeVisible({ timeout: 700 });
  }).toPass({ timeout: 10_000 });
}

export function ticketButton(
  kitchen: Page,
  step: string,
  label: string,
  round: number,
) {
  return kitchen.getByRole('button', {
    name: `${step}: table ${label}, round ${round}`,
    exact: true,
  });
}

export async function cook(kitchen: Page, label: string, round: number) {
  const ticket = (step: string) => ticketButton(kitchen, step, label, round);
  await press(ticket('Start preparing'), ticket('Mark ready'));
  await press(ticket('Mark ready'), ticket('Mark served'));
  await press(ticket('Mark served'), ticket('Served'));
}
