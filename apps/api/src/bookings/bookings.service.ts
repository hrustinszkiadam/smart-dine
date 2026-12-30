import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type Availability,
  type Checkout,
  type DayReservations,
  type GuestDetails,
  holdMinutes,
  isDepositReturned,
  type Locale,
  type NewReservation,
  type Reservation,
  type ReservationList,
  type ReservationQuery,
  reservationTransitions,
  statusesBefore,
} from '@smartdine/contracts';
import {
  type Database,
  schema,
  type Tenant,
  type Transaction,
  withTenant,
} from '@smartdine/db';
import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  notInArray,
  or,
  sql,
} from 'drizzle-orm';
import type { UserTenant } from '../auth/access.js';
import { CodedException } from '../common/coded.exception.js';
import { violates } from '../common/database-errors.js';
import { DATABASE } from '../common/database.module.js';
import { once } from '../common/once.js';
import { lock, lockTable } from '../common/table-lock.js';
import { createReservationToken } from '../auth/reservation-token.js';
import { ENV, type Env, pageUrl } from '../config/env.js';
import { OutboxService } from '../outbox/outbox.service.js';
import {
  cancelPayment,
  CheckoutService,
  openPayment,
} from '../payments/checkout.service.js';
import { StripeService } from '../payments/stripe.service.js';
import { findSchedule, readSchedule } from '../restaurants/schedule.js';
import { readFreeTables, stay } from './free-tables.js';
import { answerOffer, tellConfirmed } from './confirmed.js';
import {
  readReservations,
  selectReservations,
  withIsoMoments,
} from './reservation-rows.js';
import { bookableSlots, isBookable } from './slots.js';

const { reservations, restaurants, tables } = schema;

const hasNotStarted = gt(reservations.startsAt, sql`now()`);

@Injectable()
export class BookingsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
    private readonly outbox: OutboxService,
    private readonly stripe: StripeService,
    private readonly payments: CheckoutService,
  ) {}

  availability(tenant: Tenant, restaurantId: string, date: string) {
    // An offer that nobody accepted passes on to the next guest on the waitlist
    this.outbox.processSoon();
    return withTenant(this.db, tenant, async (tx): Promise<Availability> => {
      const schedule = await readSchedule(tx, restaurantId);
      const slots = bookableSlots(
        schedule,
        Temporal.PlainDate.from(date),
        Temporal.Now.instant(),
      );
      const starts = slots.map((slot) => slot.toInstant().toString());
      const freeTables = await readFreeTables(tx, restaurantId, starts);
      return {
        date,
        hasWaitlist: Boolean(this.env.RESEND_API_KEY),
        slots: slots.map((slot, index) => ({
          startsAt: starts[index]!,
          time: slot.toPlainTime().toString({ smallestUnit: 'minute' }),
          freeTableIds: freeTables[index]!,
        })),
      };
    });
  }

  /** Reserves the table for a few minutes and gives up the guest's previous hold. */
  async hold(
    tenant: UserTenant,
    restaurantId: string,
    key: string,
    wanted: NewReservation,
  ): Promise<Reservation> {
    const { userId } = tenant;
    try {
      return await withTenant(this.db, tenant, async (tx) => {
        await lock(tx, `user:${userId}`);
        const request = { restaurantId, ...wanted };
        return once(tx, { userId, key, request }, () =>
          this.insertHold(tx, userId, restaurantId, wanted),
        );
      });
    } catch (error) {
      if (violates(error, 'reservations_no_overlap'))
        throw new CodedException(409, 'TABLE_TAKEN');
      throw error;
    }
  }

  /**
   * May be repeated, for example with corrected details after a lost answer. An offer from the
   * waitlist already has the guest's details.
   */
  confirm(tenant: UserTenant, id: string, details?: GuestDetails) {
    return onLostTable(() =>
      this.outbox.change(tenant, async (tx, tell): Promise<Reservation> => {
        const current = await this.ownReservation(tx, tenant.userId, id);
        const isRepeated = current.status === 'confirmed';
        if (!isRepeated && current.deposit?.status === 'due') {
          throw new CodedException(409, 'DEPOSIT_REQUIRED');
        }
        // A hold that ran out is still good as long as nobody else took the table
        await lockTable(tx, current.table.id);
        if (!isRepeated) await refuseClosed(tx, current);
        const [updated] = await tx
          .update(reservations)
          .set({
            status: 'confirmed',
            holdExpiresAt: null,
            confirmedAt: sql`coalesce(${reservations.confirmedAt}, now())`,
            ...columnsOf(details),
          })
          .where(
            and(
              isOpenTo(id, details),
              inArray(reservations.status, [
                ...statusesBefore(reservationTransitions, 'confirmed'),
                'confirmed',
              ]),
            ),
          )
          .returning();
        if (!updated) {
          const now = await this.ownReservation(tx, tenant.userId, id);
          if (now.status === 'confirmed') return now;
          throw lostHold(now);
        }
        if (isRepeated) await tell(updated.restaurantId, 'tables.changed');
        else await tellConfirmed(tx, tell, updated);
        return this.ownReservation(tx, tenant.userId, id);
      }),
    );
  }

  /** Saves the details and opens Stripe's page. Only the payment itself confirms the reservation. */
  async payDeposit(
    tenant: UserTenant,
    id: string,
    details?: GuestDetails,
  ): Promise<Checkout> {
    const { restaurant, locale, status } = await withTenant(
      this.db,
      tenant,
      async (tx) => {
        const reservation = await this.ownReservation(tx, tenant.userId, id);
        const [row] = await tx
          .select({ locale: reservations.locale })
          .from(reservations)
          .where(eq(reservations.id, id));
        return { ...reservation, locale: row!.locale };
      },
    );
    const token = createReservationToken(this.env.BETTER_AUTH_SECRET, id);
    const page = pageUrl(this.env, locale, `/reservation/${token}`);
    if (status === 'confirmed') return { url: page };
    return this.payments.open(tenant, {
      start: () => this.startDeposit(tenant, id, details),
      stop: (paymentId) =>
        withTenant(this.db, tenant, (tx) => cancelPayment(tx, paymentId)),
      page: {
        title: depositTitles[locale](restaurant.name),
        locale,
        successUrl: `${page}?paid`,
        cancelUrl: page,
      },
    });
  }

  private startDeposit(tenant: UserTenant, id: string, details?: GuestDetails) {
    return onLostTable(() =>
      this.outbox.change(tenant, async (tx) => {
        const current = await this.ownReservation(tx, tenant.userId, id);
        if (current.deposit?.status !== 'due') {
          throw new CodedException(409, 'NOT_PAYABLE');
        }
        await lockTable(tx, current.table.id);
        await refuseClosed(tx, current);
        const [held] = await tx
          .update(reservations)
          .set({
            status: 'held',
            // Time to pay, but never less than an offer from the waitlist still has
            holdExpiresAt: sql`greatest(${reservations.holdExpiresAt}, now() + make_interval(mins => ${holdMinutes}))`,
            ...columnsOf(details),
          })
          .where(
            and(
              isOpenTo(id, details),
              inArray(reservations.status, ['held', 'expired']),
            ),
          )
          .returning({ restaurantId: reservations.restaurantId });
        if (!held) {
          throw lostHold(await this.ownReservation(tx, tenant.userId, id));
        }
        return openPayment(tx, {
          restaurantId: held.restaurantId,
          purpose: 'deposit',
          reservationId: id,
          ...current.deposit.amount,
        });
      }),
    );
  }

  cancel(tenant: UserTenant, id: string) {
    return this.outbox.change(
      tenant,
      async (tx, tell): Promise<Reservation> => {
        const before = await this.ownReservation(tx, tenant.userId, id);
        const [updated] = await tx
          .update(reservations)
          .set({ status: 'cancelled', holdExpiresAt: null })
          .where(
            and(
              eq(reservations.id, id),
              inArray(
                reservations.status,
                statusesBefore(reservationTransitions, 'cancelled'),
              ),
              hasNotStarted,
            ),
          )
          .returning();
        if (updated) {
          const { restaurantId, startsAt, confirmedAt } = updated;
          if (before.deposit && isDepositReturned(startsAt, new Date())) {
            await tx.execute(
              sql`SELECT return_deposit(${id}, ${before.deposit.amount.amount})`,
            );
          }
          await answerOffer(tx, id, 'declined');
          await tell(restaurantId, 'tables.changed');
          await tell(restaurantId, 'waitlist.check');
          if (confirmedAt) {
            await tell(restaurantId, 'reservation.cancelled', {
              reservationId: id,
            });
          }
        }
        const now = await this.ownReservation(tx, tenant.userId, id);
        if (now.status !== 'cancelled') {
          throw new CodedException(409, 'WRONG_STATUS');
        }
        return now;
      },
    );
  }

  readOwn(tenant: UserTenant, id: string) {
    return withTenant(this.db, tenant, (tx) =>
      this.ownReservation(tx, tenant.userId, id),
    );
  }

  listOwn(tenant: UserTenant, { when, cursor, limit }: ReservationQuery) {
    return withTenant(this.db, tenant, async (tx): Promise<ReservationList> => {
      const isUpcoming = when === 'upcoming';
      const [after] = cursor
        ? await tx
            .select({ startsAt: reservations.startsAt, id: reservations.id })
            .from(reservations)
            .where(
              and(
                eq(reservations.id, cursor),
                eq(reservations.userId, tenant.userId),
              ),
            )
        : [];
      if (cursor && !after) throw new NotFoundException();

      const order = isUpcoming ? asc : desc;
      const isNext = isUpcoming ? gt : lt;
      const rows = await selectReservations(tx)
        .where(
          and(
            eq(reservations.userId, tenant.userId),
            isNotNull(reservations.confirmedAt),
            isUpcoming ? isAhead() : sql`NOT (${isAhead()})`,
            after &&
              or(
                isNext(reservations.startsAt, after.startsAt),
                and(
                  eq(reservations.startsAt, after.startsAt),
                  isNext(reservations.id, after.id),
                ),
              ),
          ),
        )
        .orderBy(order(reservations.startsAt), order(reservations.id))
        .limit(limit + 1);
      const page = rows.slice(0, limit);
      return {
        items: await readReservations(tx, page, this.stripe),
        nextCursor: rows.length > limit ? page.at(-1)!.id : null,
      };
    });
  }

  listDay(tenant: Tenant, restaurantId: string, date: string) {
    return withTenant(this.db, tenant, async (tx): Promise<DayReservations> => {
      const [restaurant] = await tx
        .select({ timeZone: restaurants.timeZone })
        .from(restaurants)
        .where(eq(restaurants.id, restaurantId));
      if (!restaurant) throw new NotFoundException();

      const day = Temporal.PlainDate.from(date);
      const midnight = (of: Temporal.PlainDate) =>
        new Date(of.toZonedDateTime(restaurant.timeZone).epochMilliseconds);
      const rows = await tx
        .select({
          id: reservations.id,
          status: reservations.status,
          startsAt: reservations.startsAt,
          endsAt: reservations.endsAt,
          partySize: reservations.partySize,
          holdExpiresAt: reservations.holdExpiresAt,
          table: { id: tables.id, label: tables.label },
          name: reservations.guestName,
          email: reservations.guestEmail,
          phone: reservations.guestPhone,
          note: reservations.note,
        })
        .from(reservations)
        .innerJoin(tables, eq(tables.id, reservations.tableId))
        .where(
          and(
            eq(reservations.restaurantId, restaurantId),
            gte(reservations.startsAt, midnight(day)),
            lt(reservations.startsAt, midnight(day.add({ days: 1 }))),
            ne(reservations.status, 'expired'),
            // Leaves out holds that were given up
            or(
              ne(reservations.status, 'cancelled'),
              isNotNull(reservations.confirmedAt),
            ),
          ),
        )
        .orderBy(asc(reservations.startsAt), asc(tables.label));
      return {
        items: rows.map(({ name, email, phone, note, ...row }) => ({
          ...withIsoMoments(row),
          guest:
            name === null
              ? null
              : {
                  name,
                  email: email ?? '',
                  phone: phone ?? '',
                  note: note ?? '',
                },
        })),
      };
    });
  }

  private async insertHold(
    tx: Transaction,
    userId: string,
    restaurantId: string,
    { tableId, startsAt, partySize, locale }: NewReservation,
  ): Promise<Reservation> {
    const schedule = await readSchedule(tx, restaurantId);
    const start = Temporal.Instant.from(startsAt);
    const isOwnHold = and(
      eq(reservations.userId, userId),
      eq(reservations.status, 'held'),
    );
    const previous = await tx
      .select({ tableId: reservations.tableId })
      .from(reservations)
      .where(isOwnHold);
    // Always in the same order, so that guests who swap tables can't wait for each other
    const involved = new Set([
      tableId,
      ...previous.map((hold) => hold.tableId),
    ]);
    for (const id of [...involved].toSorted()) await lock(tx, `table:${id}`);

    // Only now, because the owner may have removed the table while this waited
    const [table] = await tx
      .select({ seats: tables.seats })
      .from(tables)
      .where(
        and(
          eq(tables.id, tableId),
          eq(tables.restaurantId, restaurantId),
          isNull(tables.removedAt),
        ),
      );
    if (
      !table ||
      table.seats < partySize ||
      !isBookable(schedule, start, Temporal.Now.instant())
    ) {
      throw new CodedException(409, 'NOT_BOOKABLE');
    }

    const givenUp = await tx
      .update(reservations)
      .set({ status: 'cancelled', holdExpiresAt: null })
      .where(isOwnHold)
      .returning({ id: reservations.id });
    for (const { id } of givenUp) await answerOffer(tx, id, 'declined');
    await tx.execute(sql`SELECT expire_holds(${tableId})`);

    const [held] = await tx
      .insert(reservations)
      .values({
        restaurantId,
        tableId,
        userId,
        status: 'held',
        startsAt: new Date(start.epochMilliseconds),
        endsAt: sql`${start.toString()}::timestamptz + ${stay}`,
        partySize,
        holdExpiresAt: sql`now() + make_interval(mins => ${holdMinutes})`,
        locale,
      })
      .returning({ id: reservations.id });
    return this.ownReservation(tx, userId, held!.id);
  }

  /** A member of the restaurant may see the row too, but these routes are for the guest. */
  private async ownReservation(tx: Transaction, userId: string, id: string) {
    const rows = await selectReservations(tx).where(
      and(eq(reservations.id, id), eq(reservations.userId, userId)),
    );
    const [reservation] = await readReservations(tx, rows, this.stripe);
    if (!reservation) throw new NotFoundException();
    return reservation;
  }
}

const isAhead = () =>
  and(
    gt(reservations.endsAt, sql`now()`),
    notInArray(reservations.status, ['completed', 'cancelled', 'no_show']),
  );

const depositTitles: Record<Locale, (restaurant: string) => string> = {
  en: (restaurant) => `${restaurant}, deposit for your reservation`,
  hu: (restaurant) => `${restaurant}, előleg a foglalásodhoz`,
};

const columnsOf = (details: GuestDetails | undefined) =>
  details && {
    guestName: details.name,
    guestEmail: details.email,
    guestPhone: details.phone,
    note: details.note,
  };

/** Before it starts, and once it is known who comes. */
const isOpenTo = (id: string, details: GuestDetails | undefined) =>
  and(
    eq(reservations.id, id),
    hasNotStarted,
    details ? undefined : isNotNull(reservations.guestName),
  );

const lostHold = ({ status }: Reservation) =>
  new CodedException(
    409,
    status === 'held' || status === 'expired' ? 'HOLD_EXPIRED' : 'WRONG_STATUS',
  );

/** After a hold ran out, the owner may have closed the day, or the restaurant may be hidden. */
async function refuseClosed(tx: Transaction, reservation: Reservation) {
  const { id, startsAt, holdExpiresAt } = reservation;
  if (holdExpiresAt && Date.parse(holdExpiresAt) > Date.now()) return;
  const [row] = await tx
    .select({ restaurantId: reservations.restaurantId })
    .from(reservations)
    .where(eq(reservations.id, id));
  const schedule = await findSchedule(tx, row!.restaurantId);
  const start = Temporal.Instant.from(startsAt);
  if (!schedule || !isBookable(schedule, start, Temporal.Now.instant())) {
    throw lostHold(reservation);
  }
}

async function onLostTable<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (violates(error, 'reservations_no_overlap')) {
      throw new CodedException(409, 'HOLD_EXPIRED');
    }
    throw error;
  }
}
