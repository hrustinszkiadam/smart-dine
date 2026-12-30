import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { dishPhotos } from '@smartdine/contracts';
import { schema } from '@smartdine/db';
import { and, eq, isNull } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type Client, createClient } from './client.js';
import { createApp } from './create-app.js';
import { createTestDatabase, type TestDatabase } from './database.js';
import { testEnv } from './env.js';
import { addRestaurant } from './restaurant.js';
import { addMenu, type Device, signInDevice } from './staff.js';

const {
  auditLog,
  employees,
  menuItems,
  reservations,
  restaurants,
  tables,
  tabs,
  users,
} = schema;

let app: INestApplication;
let database: TestDatabase;
let mine: Awaited<ReturnType<typeof addRestaurant>>;
let dishes: Awaited<ReturnType<typeof addMenu>>;
let owner: Device;
let slug: string;
let count = 0;

beforeAll(async () => {
  database = await createTestDatabase();
  app = await createApp(testEnv({ DATABASE_URL: database.url }));
  await app.init();
});
afterAll(async () => {
  await app.close();
  await database.close();
});
beforeEach(async () => {
  slug = `owned-${count++}`;
  mine = await addRestaurant(database, slug);
  dishes = await addMenu(database, mine.id);
  owner = await signInDevice(app, database, mine.id);
});

const publicMenu = async () =>
  (await createClient(app).get(`/api/v1/restaurants/${mine.id}/menu`)).body
    .categories;
const publicPage = async () =>
  (await createClient(app).get(`/api/v1/restaurants/${slug}`)).body;
const history = async () =>
  (await owner.get(`${owner.base}/audit-log`)).body.items;

/** A guest who has chosen a table in two days, but hasn't confirmed yet. */
async function holdTable() {
  const guest = createClient(app);
  await guest.signIn();
  const date = Temporal.Now.plainDateISO('Europe/Budapest').add({ days: 2 });
  const { slots } = (await guest.get(`${owner.base}/availability?date=${date}`))
    .body;
  const wanted = {
    tableId: mine.forTwo,
    startsAt: slots[0].startsAt,
    partySize: 2,
    locale: 'en',
  };
  const { body } = await guest
    .post(`${owner.base}/reservations`, wanted)
    .set('Idempotency-Key', randomUUID());
  return { guest, id: body.id as string, slots, wanted, date };
}
const confirm = (guest: Client, id: string) =>
  guest.post(`/api/v1/reservations/${id}/confirm`, {
    name: 'Anna Kiss',
    email: 'anna@example.com',
    phone: '+36 30 123 4567',
  });
const runOutHolds = () =>
  database.db
    .update(reservations)
    .set({ holdExpiresAt: new Date(0) })
    .where(eq(reservations.status, 'held'));

const soup = {
  name: { en: 'Fish soup', hu: 'Halászlé' },
  description: null,
  price: 420_000,
  allergens: ['fish'],
  photo: dishPhotos[0]!.src,
  isAvailable: true,
};

describe('the menu', () => {
  it('shows a new price to guests and records the old one', async () => {
    const change = { price: 350_000, name: { en: 'Stew' } };
    const path = `${owner.base}/menu/items/${dishes.stew}`;
    expect((await owner.patch(path, change)).status).toBe(204);

    const [{ items }] = await publicMenu();
    expect(items[0].price).toEqual({ amount: 350_000, currency: 'HUF' });
    const [entry] = await history();
    expect(entry).toMatchObject({
      action: 'menu.item_changed',
      details: {
        name: { en: 'Stew' },
        fields: ['price'],
        before: { price: 3000 },
        after: { price: 350_000 },
      },
    });

    await owner.patch(path, change);
    expect(await history()).toHaveLength(1);
  });

  it('gets categories and dishes, in the order the owner chooses', async () => {
    const added = await owner.post(`${owner.base}/menu/categories`, {
      name: { en: 'Soups' },
    });
    const soups: string = added.body.id;
    const dish = await owner.post(`${owner.base}/menu/items`, {
      ...soup,
      categoryId: soups,
    });
    const [mains] = await publicMenu();
    const order = {
      categories: [
        { id: soups, itemIds: [dishes.soup, dish.body.id] },
        { id: mains.id, itemIds: [dishes.soldOut, dishes.stew] },
      ],
    };
    const path = `${owner.base}/menu/order`;
    expect((await owner.put(path, order)).status).toBe(204);

    const names = (await publicMenu()).map(
      ({ items }: { items: { name: { en: string } }[] }) =>
        items.map(({ name }) => name.en),
    );
    expect(names).toEqual([
      ['Soup', 'Fish soup'],
      ['Trout', 'Stew'],
    ]);

    await owner.delete(`${owner.base}/menu/items/${dishes.stew}`);
    const outdated = await owner.put(path, order);
    expect([outdated.status, outdated.body.code]).toEqual([409, 'OUTDATED']);
    await owner.delete(`${owner.base}/menu/categories/${soups}`);
    expect(await publicMenu()).toHaveLength(1);
  });

  it('needs the main language, and one of the included photos', async () => {
    const [{ id: categoryId }] = await publicMenu();
    for (const wrong of [
      { ...soup, name: { hu: 'Halászlé' } },
      { ...soup, description: { hu: 'Pontyból' } },
      { ...soup, photo: '/photos/other.jpg' },
      { ...soup, price: -1 },
      { ...soup, price: 10.5 },
    ]) {
      const { status } = await owner.post(`${owner.base}/menu/items`, {
        ...wrong,
        categoryId,
      });
      expect(status).toBe(400);
    }
  });

  it('tells the waiter when a dish disappears during the order', async () => {
    await owner.addEmployee('Anna', '1234');
    await owner.unlock('1234');
    await owner.seatWalkIn(mine.forTwo);
    const { id } = (await owner.floor()).visits[0].tab;
    const deleted = Promise.withResolvers<void>();
    const ordering = Promise.withResolvers<void>();
    const removal = database.db.transaction(async (tx) => {
      await tx.delete(menuItems).where(eq(menuItems.id, dishes.stew));
      deleted.resolve();
      await ordering.promise;
    });
    await deleted.promise;
    const order = owner
      .order(id, [{ menuItemId: dishes.stew, quantity: 1 }])
      .then((answer) => answer);
    // Long enough for the order to read the menu and to wait for the removal
    setTimeout(ordering.resolve, 300);
    await removal;
    const { status, body } = await order;
    expect([status, body.code]).toEqual([409, 'ITEM_UNAVAILABLE']);
  });

  it('leaves the bill of a removed dish alone', async () => {
    await owner.addEmployee('Anna', '1234');
    await owner.unlock('1234');
    await owner.seatWalkIn(mine.forTwo);
    const { id } = (await owner.floor()).visits[0].tab;
    await owner.order(id, [{ menuItemId: dishes.stew, quantity: 2 }]);
    await owner.delete(`${owner.base}/menu/items/${dishes.stew}`);

    const [{ tab }] = (await owner.floor()).visits;
    expect(tab.total.amount).toBe(6000);
    expect(tab.items[0].name).toEqual({ en: 'Stew' });
  });
});

describe('opening hours', () => {
  const night = { weekday: 7, opens: '18:00', closes: '02:00' };

  it('replaces the whole week', async () => {
    const openingHours = [
      { weekday: 1, opens: '11:00', closes: '14:00' },
      { weekday: 1, opens: '14:00', closes: '22:00' },
      night,
    ];
    const path = `${owner.base}/opening-hours`;
    expect((await owner.put(path, { openingHours })).status).toBe(204);
    expect((await publicPage()).openingHours).toEqual(openingHours);
  });

  it('refuses periods that overlap, also from Sunday to Monday', async () => {
    const openingHours = [
      { weekday: 1, opens: '01:00', closes: '05:00' },
      night,
    ];
    const path = `${owner.base}/opening-hours`;
    expect((await owner.put(path, { openingHours })).status).toBe(400);
    expect((await publicPage()).openingHours).toHaveLength(7);
  });

  it('counts reservations after midnight with the evening before', async () => {
    const saturday = Temporal.PlainDate.from('2027-06-12');
    await owner.put(`${owner.base}/opening-hours`, {
      openingHours: [{ weekday: 6, opens: '17:00', closes: '02:00' }],
    });
    const at = (hour: number) => {
      const start = saturday
        .toZonedDateTime('Europe/Budapest')
        .add({ hours: hour });
      return {
        restaurantId: mine.id,
        startsAt: new Date(start.epochMilliseconds),
        endsAt: new Date(start.add({ hours: 2 }).epochMilliseconds),
        partySize: 2,
        locale: 'en' as const,
      };
    };
    await database.db.insert(reservations).values([
      {
        ...at(24),
        tableId: mine.forTwo,
        status: 'confirmed',
        confirmedAt: new Date(),
      },
      {
        ...at(18),
        tableId: mine.forFour,
        status: 'held',
        holdExpiresAt: new Date(Date.now() + 600_000),
      },
    ]);
    const close = async (date: Temporal.PlainDate) =>
      (
        await owner.post(`${owner.base}/closures`, {
          date: date.toString(),
          reason: null,
        })
      ).body;
    expect(await close(saturday)).toEqual({ reservations: 2 });
    expect(await close(saturday.add({ days: 1 }))).toEqual({ reservations: 0 });
  });

  it('is over for a hold that ran out before the day was closed', async () => {
    const { guest, id, date } = await holdTable();
    await runOutHolds();
    const closure = { date: date.toString(), reason: null };
    const { body } = await owner.post(`${owner.base}/closures`, closure);
    expect(body).toEqual({ reservations: 0 });
    const late = await confirm(guest, id);
    expect([late.status, late.body.code]).toEqual([409, 'HOLD_EXPIRED']);
    await owner.delete(`${owner.base}/closures/${date}`);
    expect((await confirm(guest, id)).status).toBe(200);
  });

  it('refuses a year that the database cannot store', async () => {
    const wrong = { date: '0000-01-01', reason: null };
    const { status } = await owner.post(`${owner.base}/closures`, wrong);
    expect(status).toBe(400);
  });

  it('closes a day and says who still has a reservation', async () => {
    const date = Temporal.Now.plainDateISO('Europe/Budapest').add({ days: 3 });
    const start = date.toZonedDateTime({
      timeZone: 'Europe/Budapest',
      plainTime: '18:00',
    });
    await database.db.insert(reservations).values({
      restaurantId: mine.id,
      tableId: mine.forTwo,
      status: 'confirmed',
      confirmedAt: new Date(),
      startsAt: new Date(start.epochMilliseconds),
      endsAt: new Date(start.add({ hours: 2 }).epochMilliseconds),
      partySize: 2,
      locale: 'en',
    });
    const closure = { date: date.toString(), reason: { en: 'Holiday' } };
    const closed = await owner.post(`${owner.base}/closures`, closure);
    expect(closed.body).toEqual({ reservations: 1 });
    expect((await publicPage()).closures).toEqual([closure]);
    const slots = async () =>
      (
        await createClient(app).get(
          `/api/v1/restaurants/${mine.id}/availability?date=${date}`,
        )
      ).body.slots;
    expect(await slots()).toEqual([]);

    const path = `${owner.base}/closures/${date}`;
    expect((await owner.delete(path)).status).toBe(204);
    expect((await owner.delete(path)).status).toBe(404);
    expect(await slots()).not.toEqual([]);
  });
});

describe('the floor plan', () => {
  const place = {
    label: '9',
    seats: 4,
    shape: 'square',
    x: 300,
    y: 100,
    width: 90,
    height: 90,
    rotation: 0,
  };
  const unchanged = { added: [], changed: [], removed: [] };
  const save = (change: object) =>
    owner.patch(`${owner.base}/floor-plan`, { ...unchanged, ...change });

  it('adds, moves and removes tables in one step', async () => {
    const { status } = await save({
      added: [place],
      changed: [
        // The two swap their labels
        { ...place, id: mine.forTwo, label: '4', x: 200 },
        { ...place, id: mine.forFour, label: '2' },
      ],
      removed: [mine.forSix],
    });
    expect(status).toBe(204);
    const { tables: shown } = await publicPage();
    expect(shown.map(({ label }: { label: string }) => label)).toEqual([
      '2',
      '4',
      '9',
    ]);
    const [entry] = await history();
    expect(entry.details).toEqual({
      added: ['9'],
      changed: ['4', '2'],
      removed: ['6'],
    });
    expect((await save({ removed: [mine.forSix] })).status).toBe(409);
    // The label of a removed table is free again
    expect((await save({ added: [{ ...place, label: '6' }] })).status).toBe(
      204,
    );
  });

  it('keeps a table that guests sit at or are coming to', async () => {
    await owner.addEmployee('Anna', '1234');
    await owner.unlock('1234');
    await owner.seatWalkIn(mine.forTwo);
    const start = Date.now() + 86_400_000;
    await database.db.insert(reservations).values({
      restaurantId: mine.id,
      tableId: mine.forFour,
      status: 'confirmed',
      confirmedAt: new Date(),
      startsAt: new Date(start),
      endsAt: new Date(start + 7_200_000),
      partySize: 2,
      locale: 'en',
    });
    for (const id of [mine.forTwo, mine.forFour]) {
      const { status, body } = await save({ added: [place], removed: [id] });
      expect([status, body.code]).toEqual([409, 'TABLE_IN_USE']);
    }
    expect((await publicPage()).tables).toHaveLength(3);
  });

  it('keeps a table that a guest is reserving, until the hold runs out', async () => {
    const { guest, id } = await holdTable();
    const refused = await save({ removed: [mine.forTwo] });
    expect([refused.status, refused.body.code]).toEqual([409, 'TABLE_IN_USE']);
    await runOutHolds();
    expect((await save({ removed: [mine.forTwo] })).status).toBe(204);
    expect((await confirm(guest, id)).status).toBe(409);
  });

  it('takes a removed table out of booking, walk-ins and the floor', async () => {
    await owner.addEmployee('Anna', '1234');
    await owner.unlock('1234');
    await save({ removed: [mine.forTwo] });
    expect((await owner.floor()).tables).toHaveLength(2);
    expect((await owner.seatWalkIn(mine.forTwo)).status).toBe(404);

    const guest = createClient(app);
    await guest.signIn();
    const date = Temporal.Now.plainDateISO('Europe/Budapest').add({ days: 2 });
    const { slots } = (
      await guest.get(
        `/api/v1/restaurants/${mine.id}/availability?date=${date}`,
      )
    ).body;
    expect(slots[0].freeTableIds).not.toContain(mine.forTwo);
    const { status, body } = await guest
      .post(`/api/v1/restaurants/${mine.id}/reservations`, {
        tableId: mine.forTwo,
        startsAt: slots[0].startsAt,
        partySize: 2,
        locale: 'en',
      })
      .set('Idempotency-Key', randomUUID());
    expect([status, body.code]).toEqual([409, 'NOT_BOOKABLE']);
  });

  it('refuses a table outside the room', async () => {
    expect((await save({ added: [{ ...place, x: 5000 }] })).status).toBe(400);
    // Inside the triangle's box, but not in the triangle
    expect((await save({ added: [{ ...place, x: 20, y: 390 }] })).status).toBe(
      400,
    );
  });
});

describe('employees', () => {
  it('get a new name and a new PIN, and lose both when they leave', async () => {
    const { body: anna } = await owner.addEmployee('Anna', '1234');
    await owner.addEmployee('Béla', '5678');
    const path = `${owner.base}/employees/${anna.id}`;
    const taken = await owner.patch(path, { pin: '5678' });
    expect([taken.status, taken.body.code]).toEqual([409, 'PIN_TAKEN']);
    await owner.patch(path, { name: 'Anna Kiss', pin: '4321' });
    expect((await owner.unlock('1234')).status).toBe(403);
    expect((await owner.unlock('4321')).body.employee.name).toBe('Anna Kiss');

    expect((await owner.delete(path)).status).toBe(204);
    expect((await owner.get(`${owner.base}/floor`)).body.code).toBe(
      'KIOSK_LOCKED',
    );
    const { body } = await owner.get(`${owner.base}/employees`);
    expect(body.items.map(({ name }: { name: string }) => name)).toEqual([
      'Béla',
    ]);
    expect((await owner.patch(path, { name: 'Anna' })).status).toBe(404);
    const saved = await database.db
      .select({ details: auditLog.details })
      .from(auditLog);
    // An id can contain any four digits
    expect(JSON.stringify(saved)).not.toContain('4321');
  });
});

const addUser = async (name: string, isVerified = true) => {
  const [user] = await database.db
    .insert(users)
    .values({
      name,
      email: `${name}-${count}@example.com`,
      emailVerified: isVerified,
    })
    .returning();
  return user!;
};
const members = async () =>
  (await owner.get(`${owner.base}/members`)).body.items;

describe('accounts', () => {
  it('are added by email and removed again', async () => {
    const user = await addUser('waiter');
    const email = user.email.toUpperCase();
    const add = (role: string) =>
      owner.post(`${owner.base}/members`, { email, role });
    expect((await add('staff')).status).toBe(204);
    expect((await add('owner')).status).toBe(204);
    expect(await members()).toContainEqual({
      userId: user.id,
      name: 'waiter',
      email: user.email,
      role: 'owner',
    });
    const path = `${owner.base}/members/${user.id}`;
    expect((await owner.delete(path)).status).toBe(204);
    expect(await members()).toHaveLength(1);
    const saved = JSON.stringify(await database.db.select().from(auditLog));
    expect(saved).not.toContain(user.email);
  });

  it('must exist and have a confirmed email address', async () => {
    const unconfirmed = await addUser('unconfirmed', false);
    for (const email of ['nobody@example.com', unconfirmed.email]) {
      const { status, body } = await owner.post(`${owner.base}/members`, {
        email,
        role: 'staff',
      });
      expect([status, body.code]).toEqual([404, 'ACCOUNT_NOT_FOUND']);
    }
  });

  it('keep one owner when two remove each other at once', async () => {
    for (let round = 0; round < 5; round++) {
      const other = await signInDevice(app, database, mine.id);
      const answers = await Promise.all([
        owner.delete(`${owner.base}/members/${other.userId}`),
        other.delete(`${owner.base}/members/${owner.userId}`),
      ]);
      const removed = answers.filter(({ status }) => status === 204);
      expect(removed).toHaveLength(1);
      if (answers[1]!.status === 204) owner = other;
    }
  });

  it('always leave the restaurant with an owner', async () => {
    const [self] = await members();
    await database.db
      .update(users)
      .set({ emailVerified: true, isAnonymous: false })
      .where(eq(users.id, owner.userId));
    await owner.post(`${owner.base}/members`, {
      email: self.email,
      role: 'staff',
    });
    const path = `${owner.base}/members/${owner.userId}`;
    expect((await owner.delete(path)).status).toBe(404);
    expect((await members())[0].role).toBe('owner');
  });
});

it("changes nothing at someone else's restaurant", async () => {
  const theirs = await addRestaurant(database, `theirs-${count}`);
  const theirDishes = await addMenu(database, theirs.id);
  const them = await signInDevice(app, database, theirs.id);
  const { body: employee } = await them.addEmployee('Cili', '1234');
  const menu = (await them.get(`${them.base}/menu`)).body;
  const [{ id: category }] = menu.categories;
  const readAll = () =>
    Promise.all(
      [tables, employees, schema.menuItems, schema.menuCategories].map(
        (table) =>
          database.db
            .select()
            .from(table)
            .where(eq(table.restaurantId, theirs.id)),
      ),
    );
  const before = await readAll();

  const { base } = owner;
  const place = { ...before[0]![0], removedAt: undefined };
  const attempts = [
    owner.patch(`${base}/menu/categories/${category}`, { name: { en: 'X' } }),
    owner.delete(`${base}/menu/categories/${category}`),
    owner.post(`${base}/menu/items`, { ...soup, categoryId: category }),
    owner.patch(`${base}/menu/items/${theirDishes.stew}`, { price: 1 }),
    owner.delete(`${base}/menu/items/${theirDishes.stew}`),
    owner.patch(`${base}/employees/${employee.id}`, { name: 'Xx' }),
    owner.delete(`${base}/employees/${employee.id}`),
    owner.delete(`${base}/members/${them.userId}`),
  ];
  for (const attempt of attempts) expect((await attempt).status).toBe(404);
  for (const change of [
    { added: [], changed: [], removed: [theirs.forTwo] },
    {
      added: [],
      changed: [{ ...place, id: theirs.forTwo, x: 300, y: 100 }],
      removed: [],
    },
  ]) {
    expect((await owner.patch(`${base}/floor-plan`, change)).status).toBe(409);
  }
  expect(await readAll()).toEqual(before);
});

/** A visit whose bill has two stews and one voided soup. */
async function addVisit(
  startsAt: string,
  status: 'completed' | 'no_show',
  partySize: number,
  isWalkIn = false,
) {
  const { db } = database;
  const start = new Date(startsAt);
  const [reservation] = await db
    .insert(reservations)
    .values({
      restaurantId: mine.id,
      tableId: mine.forSix,
      status,
      startsAt: start,
      endsAt: new Date(start.getTime() + 3_600_000),
      partySize,
      locale: 'en',
      confirmedAt: isWalkIn ? null : start,
    })
    .returning();
  if (status === 'no_show') return;
  const [tab] = await db
    .insert(tabs)
    .values({
      restaurantId: mine.id,
      tableId: mine.forSix,
      reservationId: reservation!.id,
      status: 'closed',
      currency: 'HUF',
      paidWith: 'cash',
      openedAt: start,
      closedAt: start,
    })
    .returning();
  const [ticket] = await db
    .insert(schema.tickets)
    .values({
      restaurantId: mine.id,
      tabId: tab!.id,
      number: 1,
      source: 'staff',
    })
    .returning();
  const item = { restaurantId: mine.id, ticketId: ticket!.id };
  await db.insert(schema.ticketItems).values([
    {
      ...item,
      position: 0,
      name: { en: 'Stew' },
      price: 3000,
      quantity: 2,
      status: 'served',
    },
    {
      ...item,
      position: 1,
      name: { en: 'Soup' },
      price: 1500,
      quantity: 1,
      status: 'voided',
    },
  ]);
}
const report = (from: string, until: string) =>
  owner.get(`${owner.base}/reports?from=${from}&until=${until}`);

describe('reports', () => {
  it('counts by the day at the restaurant', async () => {
    // 23:30 UTC is already the next day in Budapest
    await addVisit('2026-03-01T23:30:00Z', 'completed', 4);
    await addVisit('2026-03-02T17:00:00Z', 'completed', 2, true);
    await addVisit('2026-03-03T17:10:00Z', 'no_show', 6);
    await addVisit('2026-03-03T23:00:00Z', 'completed', 5);

    const { body } = await report('2026-03-02', '2026-03-03');
    expect(body).toEqual({
      guests: 6,
      visits: 2,
      dueReservations: 2,
      noShows: 1,
      revenue: { amount: 12_000, currency: 'HUF' },
      bills: 2,
      days: [
        { date: '2026-03-02', guests: 6, revenue: 12_000 },
        { date: '2026-03-03', guests: 0, revenue: 0 },
      ],
      hours: expect.arrayContaining([
        { weekday: 1, hour: 0, guests: 4 },
        { weekday: 1, hour: 18, guests: 2 },
      ]),
    });
  });

  it('refuses a period that is backward or too long', async () => {
    expect((await report('2026-03-02', '2026-03-01')).status).toBe(400);
    expect((await report('2024-01-01', '2026-03-01')).status).toBe(400);
    expect((await report('nonsense', '2026-03-01')).status).toBe(400);
    expect((await report('2026-01-01', '2026-12-31')).body.days).toHaveLength(
      365,
    );
  });
});

describe('the history', () => {
  it('names the employee, the account and the table', async () => {
    await owner.addEmployee('Anna', '1234');
    await owner.unlock('1234');
    await owner.seatWalkIn(mine.forTwo);
    const { id } = (await owner.floor()).visits[0].tab;
    await owner.order(id, [{ menuItemId: dishes.stew, quantity: 1 }]);
    const [ticket] = (await owner.kitchen()).tickets;
    await owner.patch(`${owner.base}/ticket-items/${ticket.items[0].id}`, {
      status: 'voided',
    });

    const { body } = await owner.get(`${owner.base}/audit-log?about=service`);
    const [self] = (await owner.get(`${owner.base}/members`)).body.items;
    expect(
      body.items.map(
        ({ action, employee, account, table }: Record<string, unknown>) => [
          action,
          employee,
          account,
          table,
        ],
      ),
    ).toEqual([
      ['item.voided', 'Anna', self.name, '2'],
      ['order.placed', 'Anna', self.name, '2'],
      ['walk_in.seated', 'Anna', self.name, '2'],
      ['kiosk.unlocked', 'Anna', self.name, null],
    ]);
  });

  it('goes on where the last page ended', async () => {
    const createdAt = new Date();
    await database.db.insert(auditLog).values(
      Array.from({ length: 5 }, () => ({
        restaurantId: mine.id,
        userId: owner.userId,
        action: 'menu.reordered' as const,
        subjectId: mine.id,
        createdAt,
      })),
    );
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const {
        body,
      }: { body: { items: { id: string }[]; nextCursor: string } } =
        await owner.get(
          `${owner.base}/audit-log?limit=2${cursor ? `&cursor=${cursor}` : ''}`,
        );
      seen.push(...body.items.map(({ id }) => id));
      cursor = body.nextCursor;
    } while (cursor);
    expect(new Set(seen).size).toBe(5);
    expect(seen).toHaveLength(5);
  });
});

describe('hiding a restaurant', () => {
  let admin: Client;

  beforeEach(async () => {
    admin = createClient(app);
    const id = await admin.signIn();
    await database.db
      .update(users)
      .set({ isAdmin: true })
      .where(eq(users.id, id));
  });

  it('takes it off the site, but its guests keep their reservations', async () => {
    const { guest, id, slots, wanted } = await holdTable();
    await confirm(guest, id);

    const path = `/api/v1/admin/restaurants/${mine.id}`;
    expect((await admin.patch(path, { isPublished: false })).status).toBe(204);
    const stranger = createClient(app);
    expect((await stranger.get(`/api/v1/restaurants/${slug}`)).status).toBe(
      404,
    );
    const { items } = (await guest.get('/api/v1/me/reservations')).body;
    expect(items).toHaveLength(1);
    const again = await guest
      .post(`${owner.base}/reservations`, {
        ...wanted,
        startsAt: slots[4].startsAt,
      })
      .set('Idempotency-Key', randomUUID());
    expect(again.status).toBe(404);
    const canceled = await guest.post(`/api/v1/reservations/${id}/cancel`);
    expect(canceled.body.status).toBe('cancelled');

    const [entry] = await history();
    expect(entry).toMatchObject({ action: 'restaurant.hidden', account: null });
    await admin.patch(path, { isPublished: true });
    expect((await stranger.get(`/api/v1/restaurants/${slug}`)).status).toBe(
      200,
    );
  });

  it('is over for a hold that ran out before', async () => {
    const { guest, id } = await holdTable();
    await runOutHolds();
    await admin.patch(`/api/v1/admin/restaurants/${mine.id}`, {
      isPublished: false,
    });
    const late = await confirm(guest, id);
    expect([late.status, late.body.code]).toEqual([409, 'HOLD_EXPIRED']);
  });

  it('lists hidden restaurants only to admins', async () => {
    await database.db
      .update(restaurants)
      .set({ isPublished: false })
      .where(eq(restaurants.id, mine.id));
    const { body } = await admin.get('/api/v1/admin/restaurants');
    expect(body.items).toContainEqual(
      expect.objectContaining({ id: mine.id, isPublished: false }),
    );
    expect((await admin.get('/api/v1/me')).body.isAdmin).toBe(true);
    expect((await owner.get('/api/v1/me')).body.isAdmin).toBe(false);
  });
});

it('leaves removed tables in the database', async () => {
  await owner.patch(`${owner.base}/floor-plan`, {
    added: [],
    changed: [],
    removed: [mine.forTwo],
  });
  const active = await database.db
    .select()
    .from(tables)
    .where(and(eq(tables.restaurantId, mine.id), isNull(tables.removedAt)));
  expect(active).toHaveLength(2);
  expect(
    await database.db
      .select()
      .from(tables)
      .where(eq(tables.restaurantId, mine.id)),
  ).toHaveLength(3);
});
