import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { createEmptyDatabase } from '../../test/database.js';
import { newRestaurant } from '../../test/restaurant.js';
import { addMember, addUser } from '../../test/user.js';
import { createDatabase } from '../client.js';
import { runMigrations } from '../migrate.js';
import { type Tenant, withTenant } from '../tenant.js';
import {
  outbox,
  payments,
  reservations,
  restaurants,
  stripeEvents,
  tables,
  waitlistEntries,
} from './index.js';

let database: ReturnType<typeof createDatabase>;
let restaurantId: string;
let reservationId: string;
let guest: Tenant;
let stranger: Tenant;
let member: Tenant;

const refused = { cause: { code: '42501' } };

beforeAll(async () => {
  const url = await createEmptyDatabase();
  await runMigrations(url);
  database = createDatabase(url);
});
afterAll(() => database.close());

beforeEach(async () => {
  const { db } = database;
  await db.delete(restaurants);
  await db.execute(sql`DELETE FROM users`);
  const [restaurant] = await db
    .insert(restaurants)
    .values(newRestaurant('mine', { isPublished: true }))
    .returning();
  restaurantId = restaurant!.id;
  guest = { userId: await addUser(db, 'guest'), restaurantId: null };
  stranger = { userId: await addUser(db, 'stranger'), restaurantId: null };
  member = await addMember(db, restaurantId);
  const [table] = await db
    .insert(tables)
    .values({
      restaurantId,
      label: '1',
      seats: 2,
      shape: 'round',
      x: 0,
      y: 0,
      width: 80,
      height: 80,
    })
    .returning();
  const startsAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
  const [reservation] = await db
    .insert(reservations)
    .values({
      restaurantId,
      tableId: table!.id,
      userId: guest.userId,
      status: 'confirmed',
      startsAt,
      endsAt: new Date(startsAt.getTime() + 60_000),
      partySize: 2,
      locale: 'en',
    })
    .returning();
  reservationId = reservation!.id;
});

const deposit = () => ({
  restaurantId,
  reservationId,
  purpose: 'deposit' as const,
  amount: 1000,
  currency: 'EUR' as const,
});
const paid = () => ({
  ...deposit(),
  status: 'paid' as const,
  paidAt: new Date(),
  stripePaymentId: 'pi_1',
});
const read = () => database.db.select().from(payments);

const start = (who: Tenant, values: typeof payments.$inferInsert) =>
  withTenant(database.db, who, (tx) => tx.insert(payments).values(values));
const change = (who: Tenant, status: 'paid' | 'canceled') =>
  withTenant(database.db, who, (tx) =>
    tx
      .update(payments)
      .set(
        status === 'paid'
          ? { status, paidAt: new Date(), stripePaymentId: 'pi_1' }
          : { status },
      ),
  );

it('lets a guest start and give up a payment, but never mark it paid', async () => {
  await expect(start(stranger, deposit())).rejects.toMatchObject(refused);
  await expect(start(guest, paid())).rejects.toMatchObject(refused);
  await start(guest, deposit());

  await expect(change(guest, 'paid')).rejects.toMatchObject(refused);
  await expect(change(member, 'paid')).rejects.toMatchObject(refused);
  await change(stranger, 'canceled');
  expect(await read()).toMatchObject([{ status: 'open' }]);
  await change(guest, 'canceled');
  expect(await read()).toMatchObject([{ status: 'canceled' }]);
});

it('allows one open payment for a reservation', async () => {
  await database.db.insert(payments).values(deposit());
  await expect(
    database.db.insert(payments).values(deposit()),
  ).rejects.toMatchObject({
    cause: { constraint: 'payments_one_open_per_reservation' },
  });
});

it('shows payments to the guest and the restaurant only', async () => {
  await database.db.insert(payments).values(paid());
  const count = (who: Tenant) =>
    withTenant(
      database.db,
      who,
      async (tx) => (await tx.select().from(payments)).length,
    );
  expect(await Promise.all([guest, member, stranger].map(count))).toEqual([
    1, 1, 0,
  ]);
  await expect(
    withTenant(database.db, member, (tx) => tx.select().from(stripeEvents)),
  ).rejects.toMatchObject(refused);
});

it('returns a deposit once, and only after a cancellation', async () => {
  await database.db.insert(payments).values(paid());
  const giveBack = (who: Tenant) =>
    withTenant(database.db, who, (tx) =>
      tx.execute(sql`SELECT return_deposit(${reservationId}, 5000)`),
    );
  await giveBack(guest);
  expect(await read()).toMatchObject([{ returnedAmount: 0 }]);
  await database.db.update(reservations).set({ status: 'cancelled' });
  await giveBack(stranger);
  expect(await read()).toMatchObject([{ returnedAmount: 0 }]);
  await giveBack(guest);
  await giveBack(guest);
  expect(await read()).toMatchObject([{ returnedAmount: 1000 }]);
  expect(await database.db.select().from(outbox)).toHaveLength(1);
});

it('keeps an entry on the waitlist to its guest', async () => {
  const entry = {
    restaurantId,
    date: '2030-01-01',
    startsFrom: new Date(),
    startsUntil: new Date(),
    partySize: 2,
    locale: 'en' as const,
    guestName: 'Anna',
    guestEmail: 'anna@example.com',
    guestPhone: '+36 30 123 4567',
    note: '',
  };
  const join = (who: Tenant) =>
    withTenant(database.db, who, (tx) =>
      tx.insert(waitlistEntries).values({ ...entry, userId: guest.userId! }),
    );
  await expect(join(stranger)).rejects.toMatchObject(refused);
  const publish = (isPublished: boolean) =>
    database.db.update(restaurants).set({ isPublished });
  await publish(false);
  await expect(join(guest)).rejects.toMatchObject(refused);
  await publish(true);
  await join(guest);
  for (const who of [stranger, member]) {
    expect(
      await withTenant(database.db, who, (tx) =>
        tx.select().from(waitlistEntries),
      ),
    ).toEqual([]);
  }
  await expect(
    withTenant(database.db, guest, (tx) =>
      tx
        .update(waitlistEntries)
        .set({ status: 'offered', offeredReservationId: reservationId }),
    ),
  ).rejects.toMatchObject(refused);
});
