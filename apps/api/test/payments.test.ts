import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { schema } from '@smartdine/db';
import {
  type Session,
  startStandIns,
  type StandIns,
} from '@smartdine/stand-ins';
import { eq, sql } from 'drizzle-orm';
import request from 'supertest';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { createReservationToken } from '../src/auth/reservation-token.js';
import { OutboxService } from '../src/outbox/outbox.service.js';
import { SettlementService } from '../src/payments/settlement.service.js';
import { type Client, createClient } from './client.js';
import { createApp } from './create-app.js';
import { createTestDatabase, type TestDatabase } from './database.js';
import { testEnv } from './env.js';
import { addRestaurant } from './restaurant.js';
import { addMenu, type Device, signInDevice } from './staff.js';

const { outbox, payments, reservations, stripeEvents, tabs } = schema;

const webhookSecret = 'whsec_only_for_tests';
const depositPerGuest = 200_000;
const date = Temporal.Now.plainDateISO('Europe/Budapest').add({ days: 3 });
const at = (time: string) =>
  date
    .toZonedDateTime({ timeZone: 'Europe/Budapest', plainTime: time })
    .toInstant()
    .toString();

let app: INestApplication;
let database: TestDatabase;
let standIns: StandIns;
let restaurant: Awaited<ReturnType<typeof addRestaurant>>;
let guest: Client;
let address: string;

beforeAll(async () => {
  standIns = await startStandIns({ webhookSecret });
  database = await createTestDatabase();
  app = await createApp(
    testEnv({
      DATABASE_URL: database.url,
      STRIPE_SECRET_KEY: 'sk_test_only_for_tests',
      STRIPE_WEBHOOK_SECRET: webhookSecret,
      STRIPE_API_URL: standIns.url,
      RESEND_API_KEY: 're_only_for_tests',
      RESEND_API_URL: standIns.url,
    }),
  );
  await app.init();
});
afterAll(async () => {
  await app.close();
  await database.close();
  await standIns.close();
});

beforeEach(async () => {
  restaurant = await addRestaurant(database, randomUUID(), { depositPerGuest });
  guest = createClient(app);
  await guest.signIn();
  address = `${randomUUID()}@example.com`;
});

const details = () => ({
  name: 'Kovács Anna',
  email: address,
  phone: '+36 30 123 4567',
});
async function hold(client = guest, startsAt = at('18:00')) {
  const { body } = await client
    .post(`/api/v1/restaurants/${restaurant.id}/reservations`, {
      tableId: restaurant.forTwo,
      startsAt,
      partySize: 2,
      locale: 'en',
    })
    .set('Idempotency-Key', randomUUID())
    .expect(201);
  return body.id as string;
}
const checkout = (id: string, client = guest) =>
  client.post(`/api/v1/reservations/${id}/checkout`, details());
const sessionAt = (url: string) =>
  standIns.sessions.get(url.split('/').at(-1)!)!;
async function openDeposit(id: string) {
  return sessionAt((await checkout(id).expect(200)).body.url);
}
function report(session: Session, id?: string) {
  const { body, signature } = standIns.eventOf(session, id);
  return sendEvent(body, signature);
}
const sendEvent = (body: string, signature: string) =>
  request(app.getHttpServer())
    .post('/api/v1/webhooks/stripe')
    .set('content-type', 'application/json')
    .set('stripe-signature', signature)
    .send(body);
async function payDeposit(id: string) {
  const session = standIns.pay((await openDeposit(id)).id);
  await report(session).expect(204);
  return session;
}
const readReservation = async (id: string) =>
  (await linked(id).get('/api/v1/linked-reservation')).body;
const readPayment = async (session: Session) => {
  const [row] = await database.db
    .select()
    .from(payments)
    .where(eq(payments.id, session.metadata.paymentId));
  return row!;
};
const emails = () => standIns.emails.filter(({ to }) => to.includes(address));
const refundsOf = ({ payment_intent }: Session) =>
  standIns.refunds.filter((refund) => refund.payment_intent === payment_intent);
/** Does everything that waits, and gives work in the background time to finish. */
async function settle() {
  await app.get(OutboxService).process();
  await vi.waitFor(async () => {
    const rows = await database.db.execute(
      sql`SELECT 1 FROM outbox WHERE processed_at IS NULL AND available_at < now() + interval '5 minutes'`,
    );
    expect(rows.rows).toEqual([]);
  });
}

/** Opens the reservation with nothing but the token from an email. */
function linked(id: string) {
  const token = createReservationToken(
    'only-used-by-the-integration-tests',
    id,
  );
  const client = createClient(app);
  return {
    get: (path: string) => client.get(path).set('X-Reservation-Token', token),
    post: (path: string) => client.post(path).set('X-Reservation-Token', token),
  };
}

const runOut = (id: string) =>
  database.db
    .update(reservations)
    .set({ holdExpiresAt: sql`now() - interval '1 minute'` })
    .where(eq(reservations.id, id));
const repeatEmails = () =>
  database.db
    .update(outbox)
    .set({ availableAt: sql`now()`, processedAt: null })
    .where(eq(outbox.type, 'reservation.confirmed'));

describe('a deposit', () => {
  it('confirms the reservation once it is paid', async () => {
    const id = await hold();
    const refused = await guest.post(
      `/api/v1/reservations/${id}/confirm`,
      details(),
    );
    expect([refused.status, refused.body.code]).toEqual([
      409,
      'DEPOSIT_REQUIRED',
    ]);

    const session = await openDeposit(id);
    expect(session).toMatchObject({ amount_total: 400_000, currency: 'huf' });
    expect((await readReservation(id)).status).toBe('held');
    await report(standIns.pay(session.id)).expect(204);

    expect(await readReservation(id)).toMatchObject({
      status: 'confirmed',
      deposit: { amount: { amount: 400_000, currency: 'HUF' }, status: 'paid' },
    });
    await settle();
    expect(emails()).toHaveLength(1);
    expect(emails()[0]).toMatchObject({
      attachments: [{ filename: 'reservation.ics' }],
    });
    expect(emails()[0]!.text).not.toContain('Kovács');
  });

  it('opens the same page again', async () => {
    const id = await hold();
    const first = await openDeposit(id);
    expect((await openDeposit(id)).id).toBe(first.id);
    standIns.expire(first.id);
    expect((await openDeposit(id)).id).not.toBe(first.id);
  });

  it('counts an event once, however often it comes', async () => {
    const id = await hold();
    const session = standIns.pay((await openDeposit(id)).id);
    const event = `evt_${randomUUID()}`;
    await Promise.all([1, 2, 3].map(() => report(session, event).expect(204)));
    await report(session, event).expect(204);
    await report(session).expect(204);
    await settle();
    expect(emails()).toHaveLength(1);
    const saved = await database.db
      .select()
      .from(stripeEvents)
      .where(eq(stripeEvents.id, event));
    expect(saved).toHaveLength(1);
  });

  it('stays paid when an older event comes late', async () => {
    const id = await hold();
    const open = await openDeposit(id);
    const expired = { ...open, status: 'expired' as const };
    await report(standIns.pay(open.id)).expect(204);
    await report(expired).expect(204);
    expect((await readReservation(id)).status).toBe('confirmed');
    expect((await readPayment(open)).status).toBe('paid');
  });

  it('counts when the payment was given up here first', async () => {
    const id = await hold();
    const open = await openDeposit(id);
    await report({ ...open, status: 'expired' }).expect(204);
    expect((await readPayment(open)).status).toBe('canceled');
    await report(standIns.pay(open.id)).expect(204);
    expect((await readReservation(id)).status).toBe('confirmed');
  });

  it('still gets the table after the hold ran out, if it is free', async () => {
    const id = await hold();
    const session = await openDeposit(id);
    await runOut(id);
    await report(standIns.pay(session.id)).expect(204);
    expect((await readReservation(id)).status).toBe('confirmed');
  });

  it('goes back when someone else has the table', async () => {
    const id = await hold();
    const session = await openDeposit(id);
    await runOut(id);
    const other = createClient(app);
    await other.signIn();
    await hold(other);

    await report(standIns.pay(session.id)).expect(204);
    await settle();
    expect(await readReservation(id)).toMatchObject({
      status: 'expired',
      deposit: { status: 'returned' },
    });
    expect(refundsOf(session)).toMatchObject([{ amount: 400_000 }]);
    expect(emails().map(({ subject }) => subject)).toEqual([
      expect.stringContaining('could not be reserved'),
    ]);
  });

  it('goes back once when the guest cancels a day ahead', async () => {
    const id = await hold();
    const session = await payDeposit(id);
    const cancel = () => guest.post(`/api/v1/reservations/${id}/cancel`);
    await Promise.all([cancel().expect(200), cancel().expect(200)]);
    await settle();
    expect(refundsOf(session)).toMatchObject([{ amount: 400_000 }]);
    expect((await readPayment(session)).returnedAt).not.toBeNull();
    expect((await readReservation(id)).deposit.status).toBe('returned');
    // The confirmation may have been skipped, because its turn came after the cancellation
    expect(emails().at(-1)!.text).toContain('on its way back');
  });

  it('stays with the restaurant when the guest cancels later', async () => {
    const id = await hold();
    const session = await payDeposit(id);
    await database.db
      .update(reservations)
      .set({ startsAt: sql`now() + interval '23 hours'` })
      .where(eq(reservations.id, id));
    await guest.post(`/api/v1/reservations/${id}/cancel`).expect(200);
    await settle();
    expect(refundsOf(session)).toEqual([]);
    expect(emails().at(-1)!.text).toContain('keeps the deposit');
  });

  it('goes back when the guest deletes the account', async () => {
    const id = await hold();
    const session = await payDeposit(id);
    await guest.post('/api/auth/delete-user').expect(200);
    await settle();
    expect(refundsOf(session)).toHaveLength(1);
  });

  it('goes back when the account was deleted before the payment arrived', async () => {
    const id = await hold();
    const session = await openDeposit(id);
    await database.db
      .update(reservations)
      .set({ status: 'expired', holdExpiresAt: null })
      .where(eq(reservations.id, id));
    await guest.post('/api/auth/delete-user').expect(200);
    await report(standIns.pay(session.id)).expect(204);
    await settle();
    expect(refundsOf(session)).toHaveLength(1);
  });

  it('is found by asking Stripe when no event came', async () => {
    const id = await hold();
    const session = standIns.pay((await openDeposit(id)).id);
    await database.db
      .update(payments)
      .set({ createdAt: sql`now() - interval '1 hour'` })
      .where(eq(payments.id, session.metadata.paymentId));
    await app.get(SettlementService).catchUp();
    expect((await readReservation(id)).status).toBe('confirmed');
  });
});

it('refuses events that Stripe did not sign', async () => {
  const id = await hold();
  const session = standIns.pay((await openDeposit(id)).id);
  const { body } = standIns.eventOf(session);
  for (const signature of ['', `t=${Math.floor(Date.now() / 1000)},v1=0000`]) {
    await sendEvent(body, signature).expect(400);
  }
  expect((await readReservation(id)).status).toBe('held');
});

describe('an email', () => {
  it('is sent later when the first attempt fails', async () => {
    standIns.breakEmail(true);
    await payDeposit(await hold());
    await vi.waitFor(async () => {
      const [event] = await database.db
        .select()
        .from(outbox)
        .where(
          sql`${outbox.restaurantId} = ${restaurant.id} AND ${outbox.type} = 'reservation.confirmed'`,
        );
      expect(event?.lastError).toContain('Resend answered 500');
    });
    standIns.breakEmail(false);
    await repeatEmails();
    await settle();
    expect(emails()).toHaveLength(1);
  });

  it('is sent once when the process stops right after sending it', async () => {
    await payDeposit(await hold());
    await settle();
    await repeatEmails();
    await settle();
    expect(emails()).toHaveLength(1);
  });
});

describe('a link from an email', () => {
  it('opens its own reservation only', async () => {
    const id = await hold();
    expect((await readReservation(id)).id).toBe(id);
    await createClient(app).get('/api/v1/linked-reservation').expect(401);
    const [, signature] = createReservationToken('another secret', id).split(
      '.',
    );
    await createClient(app)
      .get('/api/v1/linked-reservation')
      .set('X-Reservation-Token', `${id}.${signature}`)
      .expect(401);
  });

  it('cancels without a session', async () => {
    const id = await hold();
    await payDeposit(id);
    const { body } = await linked(id)
      .post('/api/v1/linked-reservation/cancel')
      .expect(200);
    expect(body.status).toBe('cancelled');
  });
});

describe('a bill', () => {
  let device: Device;
  let stew: string;
  let tabId: string;
  let phone: Client;
  let token: string;

  const withToken = (path = '', body: object = {}) =>
    phone
      .post(`/api/v1/table-session${path}`, body)
      .set('X-Table-Token', token);
  const order = (quantity = 10) =>
    withToken('/tickets', { items: [{ menuItemId: stew, quantity }] }).set(
      'Idempotency-Key',
      randomUUID(),
    );
  const payBill = () => withToken('/checkout', { locale: 'en' });
  const openBill = async () =>
    sessionAt((await payBill().expect(200)).body.url);
  const close = (body: object) =>
    device.post(`${device.base}/tabs/${tabId}/close`, body);
  const cancelCheckout = () =>
    device.post(`${device.base}/tabs/${tabId}/cancel-checkout`);
  const readTab = async () =>
    (await phone.get('/api/v1/table-session').set('X-Table-Token', token)).body
      .tab;
  const savedTab = async () => {
    const [tab] = await database.db
      .select()
      .from(tabs)
      .where(eq(tabs.id, tabId));
    return tab!;
  };
  const visitOf = async () => (await device.floor()).visits;

  async function openTable(seat: () => Promise<unknown>) {
    await seat();
    tabId = (await visitOf())[0].tab.id;
    const { body } = await device
      .post(`${device.base}/table-sessions`, { tabId })
      .expect(201);
    token = body.token;
    phone = createClient(app);
  }

  beforeEach(async () => {
    ({ stew } = await addMenu(database, restaurant.id));
    device = await signInDevice(app, database, restaurant.id);
    await device.addEmployee('Anna', '1234');
    await device.unlock('1234');
    await openTable(async () =>
      device.seatWalkIn(restaurant.forTwo).expect(204),
    );
  });

  it('is paid on the phone and frees the table', async () => {
    await order().expect(201);
    const session = await openBill();
    expect(session.amount_total).toBe(30_000);
    expect(await readTab()).toMatchObject({
      status: 'paying',
      isPayingOnline: true,
    });
    await report(standIns.pay(session.id)).expect(204);
    expect(await savedTab()).toMatchObject({
      status: 'closed',
      paidWith: 'online',
    });
    expect(await visitOf()).toEqual([]);
  });

  it('is too small to pay online', async () => {
    await order(1).expect(201);
    const { status, body } = await payBill();
    expect([status, body.code]).toEqual([409, 'NOT_PAYABLE']);
    expect((await savedTab()).status).toBe('open');
  });

  it('takes no orders while it is being paid', async () => {
    await order().expect(201);
    const session = await openBill();
    await order().expect(409);
    await withToken('/checkout/cancel').expect(204);
    expect(standIns.sessions.get(session.id)!.status).toBe('expired');
    await order().expect(201);
    expect((await openBill()).amount_total).toBe(60_000);
  });

  it('is settled once by the guest and the cashier', async () => {
    await order().expect(201);
    const session = await openBill();
    const early = await close({ paidWith: 'cash', total: 30_000 });
    expect([early.status, early.body.code]).toEqual([409, 'PAYING_ONLINE']);

    standIns.pay(session.id);
    const late = await cancelCheckout();
    expect([late.status, late.body.code]).toEqual([409, 'ALREADY_PAID']);
    await close({ paidWith: 'cash', total: 30_000 }).expect(409);
    await report(standIns.sessions.get(session.id)!).expect(204);
    await settle();
    expect((await savedTab()).paidWith).toBe('online');
    expect(refundsOf(session)).toEqual([]);
  });

  it('can be paid to the cashier after all', async () => {
    await order().expect(201);
    const session = await openBill();
    await cancelCheckout().expect(204);
    expect(standIns.sessions.get(session.id)!.status).toBe('expired');
    await close({ paidWith: 'cash', total: 30_000 }).expect(204);
    // Stripe also tells about the page that was closed here
    await report(standIns.sessions.get(session.id)!).expect(204);
    expect(await savedTab()).toMatchObject({
      status: 'closed',
      paidWith: 'cash',
    });
  });

  it('opens again when nobody pays in time', async () => {
    await order().expect(201);
    const session = await openBill();
    await report(standIns.expire(session.id)).expect(204);
    expect(await readTab()).toMatchObject({
      status: 'open',
      isPayingOnline: false,
    });
  });

  it('opens again when Stripe has no page for it', async () => {
    await order().expect(201);
    standIns.breakStripe(true);
    await payBill().expect(500);
    standIns.breakStripe(false);
    expect(await savedTab()).toMatchObject({ status: 'open' });
    expect((await openBill()).amount_total).toBe(30_000);
  });

  it('has one page for two phones that both find the old one expired', async () => {
    await order().expect(201);
    const old = await openBill();
    standIns.expire(old.id);
    const first = await openBill();
    expect(first.id).not.toBe(old.id);
    const both = await Promise.all([openBill(), openBill()]);
    expect(both.map(({ id }) => id)).toEqual([first.id, first.id]);
  });

  it('is not paid by phone once the cashier has taken over', async () => {
    await order().expect(201);
    await openBill();
    await cancelCheckout().expect(204);
    const { status, body } = await payBill();
    expect([status, body.code]).toEqual([409, 'NOT_PAYABLE']);

    await device
      .patch(`${device.base}/tabs/${tabId}`, { status: 'open' })
      .expect((response) => expect(response.status).toBeLessThan(300));
    await openBill();
  });

  it('stays with the cashier when Stripe reports first', async () => {
    await order().expect(201);
    const session = await openBill();
    standIns.breakStripe(true);
    await cancelCheckout().expect(500);
    standIns.breakStripe(false);
    await report(standIns.expire(session.id)).expect(204);
    expect(await savedTab()).toMatchObject({
      status: 'paying',
      paysCashier: true,
    });
    expect((await payBill()).body.code).toBe('NOT_PAYABLE');
    await cancelCheckout().expect(204);
    await close({ paidWith: 'cash', total: 30_000 }).expect(204);
  });

  it('sends the money back when the bill was settled meanwhile', async () => {
    await order().expect(201);
    const session = await openBill();
    await database.db
      .update(tabs)
      .set({
        status: 'closed',
        closedAt: sql`now()`,
        payingSince: null,
        paidWith: 'cash',
      })
      .where(eq(tabs.id, tabId));
    await report(standIns.pay(session.id)).expect(204);
    await settle();
    expect(refundsOf(session)).toMatchObject([{ amount: 30_000 }]);
  });

  describe('with a deposit', () => {
    let deposit: Session;
    beforeEach(async () => {
      await close({ total: 0 }).expect(204);
      const id = await hold();
      deposit = await payDeposit(id);
      await database.db
        .update(reservations)
        .set({
          startsAt: sql`now() + interval '5 minutes'`,
          endsAt: sql`now() + interval '2 hours'`,
        })
        .where(eq(reservations.id, id));
      await openTable(async () =>
        device
          .post(`${device.base}/reservations/${id}/seat`)
          .expect((response) => expect(response.status).toBeLessThan(300)),
      );
    });

    it('costs that much less', async () => {
      for (let round = 0; round < 8; round++) await order(20).expect(201);
      expect(await readTab()).toMatchObject({
        total: { amount: 480_000 },
        deposit: { amount: 400_000 },
        due: { amount: 80_000 },
      });
      expect((await openBill()).amount_total).toBe(80_000);
    });

    it('gives back what the bill leaves', async () => {
      await order().expect(201);
      await payBill().expect(409);
      await close({ total: 30_000 }).expect(204);
      await settle();
      expect((await savedTab()).paidWith).toBe('online');
      expect(refundsOf(deposit)).toMatchObject([{ amount: 370_000 }]);
    });
  });
});
