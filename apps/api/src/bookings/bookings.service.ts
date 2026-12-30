import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type Availability,
  type DayReservations,
  type GuestDetails,
  holdMinutes,
  type NewReservation,
  type Reservation,
  type ReservationList,
  type ReservationQuery,
  reservationTransitions,
  statusesBefore,
  stayMinutes,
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
import { OutboxService } from '../outbox/outbox.service.js';
import { readHours } from '../restaurants/hours.js';
import {
  findReservation,
  selectReservations,
  withIsoMoments,
} from './reservation-rows.js';
import { bookableSlots, isBookable } from './slots.js';

const { reservations, restaurants, tables } = schema;

const stay = sql`make_interval(mins => ${stayMinutes})`;
const hasNotStarted = gt(reservations.startsAt, sql`now()`);

@Injectable()
export class BookingsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly outbox: OutboxService,
  ) {}

  availability(tenant: Tenant, restaurantId: string, date: string) {
    return withTenant(this.db, tenant, async (tx): Promise<Availability> => {
      const schedule = await readSchedule(tx, restaurantId);
      const slots = bookableSlots(
        schedule,
        Temporal.PlainDate.from(date),
        Temporal.Now.instant(),
      );
      const starts = slots.map((slot) => slot.toInstant().toString());
      const { rows } = await tx.execute<{ table_ids: string[] }>(
        sql`SELECT free.table_ids
          FROM unnest(${sql.param(starts)}::timestamptz[]) WITH ORDINALITY AS wanted (starts_at, position)
          JOIN free_tables(${restaurantId}, ${sql.param(starts)}::timestamptz[], ${stay}) AS free USING (starts_at)
          ORDER BY wanted.position`,
      );
      return {
        date,
        slots: slots.map((slot, index) => ({
          startsAt: starts[index]!,
          time: slot.toPlainTime().toString({ smallestUnit: 'minute' }),
          freeTableIds: rows[index]!.table_ids,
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
          insertHold(tx, userId, restaurantId, wanted),
        );
      });
    } catch (error) {
      if (violates(error, 'reservations_no_overlap'))
        throw new CodedException(409, 'TABLE_TAKEN');
      throw error;
    }
  }

  /** May be repeated, for example with corrected details after a lost answer. */
  async confirm(tenant: UserTenant, id: string, details: GuestDetails) {
    try {
      return await this.confirmOwn(tenant, id, details);
    } catch (error) {
      if (violates(error, 'reservations_no_overlap'))
        throw new CodedException(409, 'HOLD_EXPIRED');
      throw error;
    }
  }

  private confirmOwn(tenant: UserTenant, id: string, details: GuestDetails) {
    return this.outbox.change(
      tenant,
      async (tx, tell): Promise<Reservation> => {
        const current = await ownReservation(tx, tenant.userId, id);

        // A hold that ran out is still good as long as nobody else took the table
        await lockTable(tx, current.table.id);
        const [updated] = await tx
          .update(reservations)
          .set({
            status: 'confirmed',
            holdExpiresAt: null,
            confirmedAt: sql`coalesce(${reservations.confirmedAt}, now())`,
            guestName: details.name,
            guestEmail: details.email,
            guestPhone: details.phone,
            note: details.note,
          })
          .where(
            and(
              eq(reservations.id, id),
              inArray(reservations.status, [
                ...statusesBefore(reservationTransitions, 'confirmed'),
                'confirmed',
              ]),
              hasNotStarted,
            ),
          )
          .returning({ restaurantId: reservations.restaurantId });
        if (updated) await tell(updated.restaurantId, 'tables.changed');
        const now = await ownReservation(tx, tenant.userId, id);
        if (updated || now.status === 'confirmed') return now;
        throw new CodedException(
          409,
          now.status === 'held' || now.status === 'expired'
            ? 'HOLD_EXPIRED'
            : 'WRONG_STATUS',
        );
      },
    );
  }

  cancel(tenant: UserTenant, id: string) {
    return this.outbox.change(
      tenant,
      async (tx, tell): Promise<Reservation> => {
        await ownReservation(tx, tenant.userId, id);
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
          .returning({ restaurantId: reservations.restaurantId });
        if (updated) await tell(updated.restaurantId, 'tables.changed');
        const now = await ownReservation(tx, tenant.userId, id);
        if (now.status !== 'cancelled') {
          throw new CodedException(409, 'WRONG_STATUS');
        }
        return now;
      },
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
            isNull(restaurants.demoExpiresAt),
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
        items: page.map(withIsoMoments),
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
}

const isAhead = () =>
  and(
    gt(reservations.endsAt, sql`now()`),
    notInArray(reservations.status, ['completed', 'cancelled', 'no_show']),
  );

async function readSchedule(tx: Transaction, restaurantId: string) {
  const [restaurant] = await tx
    .select({ id: restaurants.id, timeZone: restaurants.timeZone })
    .from(restaurants)
    .where(eq(restaurants.id, restaurantId));
  if (!restaurant) throw new NotFoundException();
  const hours = await readHours(tx, restaurant);
  return { timeZone: restaurant.timeZone, ...hours };
}

async function insertHold(
  tx: Transaction,
  userId: string,
  restaurantId: string,
  { tableId, startsAt, partySize, locale }: NewReservation,
): Promise<Reservation> {
  const schedule = await readSchedule(tx, restaurantId);
  const [table] = await tx
    .select({ seats: tables.seats })
    .from(tables)
    .where(and(eq(tables.id, tableId), eq(tables.restaurantId, restaurantId)));
  const start = Temporal.Instant.from(startsAt);
  if (
    !table ||
    table.seats < partySize ||
    !isBookable(schedule, start, Temporal.Now.instant())
  ) {
    throw new CodedException(409, 'NOT_BOOKABLE');
  }

  const isOwnHold = and(
    eq(reservations.userId, userId),
    eq(reservations.status, 'held'),
  );
  const previous = await tx
    .select({ tableId: reservations.tableId })
    .from(reservations)
    .where(isOwnHold);
  // Always in the same order, so that guests who swap tables can't wait for each other
  const involved = new Set([tableId, ...previous.map((hold) => hold.tableId)]);
  for (const id of [...involved].toSorted()) await lock(tx, `table:${id}`);

  await tx
    .update(reservations)
    .set({ status: 'cancelled', holdExpiresAt: null })
    .where(isOwnHold);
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
  return ownReservation(tx, userId, held!.id);
}

/** A member of the restaurant may see the row too, but these routes are for the guest. */
async function ownReservation(tx: Transaction, userId: string, id: string) {
  const [own] = await tx
    .select({ id: reservations.id })
    .from(reservations)
    .where(and(eq(reservations.id, id), eq(reservations.userId, userId)));
  const reservation = own && (await findReservation(tx, own.id));
  if (!reservation) throw new NotFoundException();
  return reservation;
}
