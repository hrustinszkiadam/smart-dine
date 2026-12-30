import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  arrivalHours,
  type Floor,
  reservationTransitions,
  statusesBefore,
  stayMinutes,
  type WalkIn,
} from '@smartdine/contracts';
import {
  type Database,
  schema,
  type Transaction,
  withTenant,
} from '@smartdine/db';
import {
  and,
  asc,
  eq,
  gt,
  inArray,
  isNull,
  lt,
  lte,
  ne,
  sql,
} from 'drizzle-orm';
import type { Actor } from '../auth/access.js';
import { CodedException } from '../common/coded.exception.js';
import { violates } from '../common/database-errors.js';
import { DATABASE } from '../common/database.module.js';
import { lockTable } from '../common/table-lock.js';
import { record } from '../kiosk/audit.js';
import { readBills } from '../orders/bill.js';
import { OutboxService } from '../outbox/outbox.service.js';

const { reservations, restaurants, tables, tabs } = schema;

const isExpected = and(
  inArray(
    reservations.status,
    statusesBefore(reservationTransitions, 'seated'),
  ),
  lt(
    reservations.startsAt,
    sql`now() + make_interval(hours => ${arrivalHours})`,
  ),
);

@Injectable()
export class FloorService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly outbox: OutboxService,
  ) {}

  read(actor: Actor) {
    const { restaurantId } = actor;
    return withTenant(this.db, actor, async (tx): Promise<Floor> => {
      const [restaurant] = await tx
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, restaurantId));
      const plan = await tx
        .select()
        .from(tables)
        .where(
          and(eq(tables.restaurantId, restaurantId), isNull(tables.removedAt)),
        )
        .orderBy(sql`length(${tables.label})`, asc(tables.label));
      const visits = await tx
        .select({
          tab: tabs,
          guests: reservations.partySize,
          guestName: reservations.guestName,
        })
        .from(tabs)
        .innerJoin(reservations, eq(reservations.id, tabs.reservationId))
        .where(
          and(eq(tabs.restaurantId, restaurantId), ne(tabs.status, 'closed')),
        )
        .orderBy(asc(tabs.openedAt));
      const bills = await readBills(
        tx,
        visits.map(({ tab }) => tab),
      );
      const arrivals = await tx
        .select({
          reservationId: reservations.id,
          tableId: reservations.tableId,
          startsAt: reservations.startsAt,
          guests: reservations.partySize,
          name: reservations.guestName,
          note: reservations.note,
        })
        .from(reservations)
        .where(
          and(
            eq(reservations.restaurantId, restaurantId),
            isExpected,
            gt(reservations.endsAt, sql`now()`),
          ),
        )
        .orderBy(asc(reservations.startsAt), asc(reservations.id));

      return {
        restaurant: restaurant!,
        room: restaurant!.room,
        tables: plan,
        visits: visits.map(({ tab, guests, guestName }) => ({
          tableId: tab.tableId,
          guests,
          guestName,
          tab: bills.get(tab.id)!,
        })),
        arrivals: arrivals.map((arrival) => ({
          ...arrival,
          startsAt: arrival.startsAt.toISOString(),
          note: arrival.note ?? '',
        })),
      };
    });
  }

  async seat(actor: Actor, reservationId: string) {
    await this.occupy(actor, async (tx) => {
      const { tableId } = await this.findReservation(tx, actor, reservationId);
      const [seated] = await tx
        .update(reservations)
        .set({ status: 'seated' })
        .where(and(eq(reservations.id, reservationId), isExpected))
        .returning({ id: reservations.id });
      if (!seated) throw new CodedException(409, 'WRONG_STATUS');
      await record(tx, actor, 'reservation.seated', reservationId);
      return { reservationId, tableId };
    });
  }

  /** Guests without a reservation get one that starts now and ends before the next one. */
  async seatWalkIn(actor: Actor, { tableId, partySize }: WalkIn) {
    const { restaurantId } = actor;
    await this.occupy(actor, async (tx) => {
      await lockTable(tx, tableId);
      const [place] = await tx
        .select({ locale: restaurants.defaultLocale })
        .from(tables)
        .innerJoin(restaurants, eq(restaurants.id, tables.restaurantId))
        .where(
          and(
            eq(tables.id, tableId),
            eq(tables.restaurantId, restaurantId),
            isNull(tables.removedAt),
          ),
        );
      if (!place) throw new NotFoundException();
      const next = tx
        .select({ startsAt: sql`min(${reservations.startsAt})` })
        .from(reservations)
        .where(
          and(
            eq(reservations.tableId, tableId),
            inArray(reservations.status, ['held', 'confirmed']),
            gt(reservations.startsAt, sql`now()`),
          ),
        );
      const [walkIn] = await tx
        .insert(reservations)
        .values({
          restaurantId,
          tableId,
          status: 'seated',
          startsAt: sql`now()`,
          endsAt: sql`least(now() + make_interval(mins => ${stayMinutes}), (${next}))`,
          partySize,
          locale: place.locale,
        })
        .returning({ id: reservations.id });
      const reservationId = walkIn!.id;
      await record(tx, actor, 'walk_in.seated', reservationId, { partySize });
      return { reservationId, tableId };
    });
  }

  async markNoShow(actor: Actor, reservationId: string) {
    await this.outbox.change(actor, async (tx, tell) => {
      await this.findReservation(tx, actor, reservationId);
      const [missed] = await tx
        .update(reservations)
        .set({ status: 'no_show' })
        .where(
          and(
            eq(reservations.id, reservationId),
            inArray(
              reservations.status,
              statusesBefore(reservationTransitions, 'no_show'),
            ),
            // Before that, they can still come
            lte(reservations.startsAt, sql`now()`),
          ),
        )
        .returning({ id: reservations.id });
      if (!missed) throw new CodedException(409, 'WRONG_STATUS');
      await record(tx, actor, 'reservation.no_show', reservationId);
      await tell(actor.restaurantId, 'tables.changed');
    });
  }

  /** Opens the bill of the guests that `seat` put at a table. */
  private async occupy(
    actor: Actor,
    seat: (
      tx: Transaction,
    ) => Promise<{ reservationId: string; tableId: string }>,
  ) {
    const { restaurantId } = actor;
    try {
      await this.outbox.change(actor, async (tx, tell) => {
        const seated = await seat(tx);
        const [restaurant] = await tx
          .select({ currency: restaurants.currency })
          .from(restaurants)
          .where(eq(restaurants.id, restaurantId));
        await tx.insert(tabs).values({
          restaurantId,
          ...seated,
          currency: restaurant!.currency,
        });
        await tell(restaurantId, 'tables.changed');
      });
    } catch (error) {
      if (
        violates(error, 'tabs_one_per_table') ||
        violates(error, 'reservations_no_overlap')
      ) {
        throw new CodedException(409, 'TABLE_TAKEN');
      }
      throw error;
    }
  }

  private async findReservation(
    tx: Transaction,
    { restaurantId }: Actor,
    id: string,
  ) {
    const [reservation] = await tx
      .select({ tableId: reservations.tableId })
      .from(reservations)
      .where(
        and(
          eq(reservations.id, id),
          eq(reservations.restaurantId, restaurantId),
        ),
      );
    if (!reservation) throw new NotFoundException();
    return reservation;
  }
}
