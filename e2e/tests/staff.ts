import { randomInt } from 'node:crypto';
import type { Browser, Page } from '@playwright/test';
import { createDatabase, schema } from '@smartdine/db';
import { eq } from 'drizzle-orm';
import { expect, test as base } from './booking.js';

const databaseUrl = process.env.DATABASE_URL;
const { employees, memberships, restaurants } = schema;

export const staffPage = (view: 'floor' | 'cashier' | 'kitchen') =>
  `/manage/fustos-kanal/${view}`;

interface Kiosk {
  employee: string;
  pin: string;
  /** Another device of the restaurant, signed in to the same account. */
  openDevice: () => Promise<Page>;
}

/** The page belongs to an account that works at the restaurant. Nothing in the site can give it that yet. */
export const test = base.extend<{ kiosk: Kiosk }>({
  kiosk: async ({ page, browser, baseURL, extraHTTPHeaders }, use) => {
    test.skip(!databaseUrl, 'needs the database behind the site');
    const database = createDatabase(databaseUrl!);
    const { db } = database;
    const headers = { origin: baseURL! };

    await page.request.post('/api/auth/sign-in/anonymous', {
      headers,
      data: {},
    });
    const { user } = await (await page.request.get('/api/v1/me')).json();
    const [restaurant] = await db
      .select({ id: restaurants.id })
      .from(restaurants)
      .where(eq(restaurants.slug, 'fustos-kanal'));
    const restaurantId = restaurant!.id;
    await db
      .insert(memberships)
      .values({ userId: user.id, restaurantId, role: 'owner' });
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
