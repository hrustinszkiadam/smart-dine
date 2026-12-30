import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type { MemberRole } from '@smartdine/contracts';
import { schema } from '@smartdine/db';
import { createClient } from './client.js';
import type { TestDatabase } from './database.js';

const { memberships, menuCategories, menuItems } = schema;

/** A device that is signed in at the restaurant. */
export async function signInDevice(
  app: INestApplication,
  { db }: TestDatabase,
  restaurantId: string,
  role: MemberRole = 'owner',
) {
  const client = createClient(app);
  const userId = await client.signIn();
  await db.insert(memberships).values({ userId, restaurantId, role });
  const base = `/api/v1/restaurants/${restaurantId}`;
  return {
    ...client,
    base,
    userId,
    unlock: (pin: string) => client.post(`${base}/kiosk/unlock`, { pin }),
    addEmployee: (name: string, pin: string) =>
      client.post(`${base}/employees`, { name, pin }),
    seatWalkIn: (tableId: string, partySize = 2) =>
      client.post(`${base}/walk-ins`, { tableId, partySize }),
    order: (tabId: string, items: object[], key: string = randomUUID()) =>
      client
        .post(`${base}/tickets`, { tabId, items })
        .set('Idempotency-Key', key),
    floor: async () => (await client.get(`${base}/floor`)).body,
    kitchen: async () => (await client.get(`${base}/kitchen`)).body,
  };
}
export type Device = Awaited<ReturnType<typeof signInDevice>>;

export async function addMenu({ db }: TestDatabase, restaurantId: string) {
  const [category] = await db
    .insert(menuCategories)
    .values({ restaurantId, name: { en: 'Mains' }, position: 0 })
    .returning();
  const dish = { restaurantId, categoryId: category!.id, allergens: [] };
  const [stew, soup, soldOut] = await db
    .insert(menuItems)
    .values([
      { ...dish, name: { en: 'Stew' }, position: 0, price: 3000 },
      { ...dish, name: { en: 'Soup' }, position: 1, price: 1500 },
      {
        ...dish,
        name: { en: 'Trout' },
        position: 2,
        price: 5000,
        isAvailable: false,
      },
    ])
    .returning();
  return { stew: stew!.id, soup: soup!.id, soldOut: soldOut!.id };
}
