import {
  Inject,
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common';
import {
  type NewWaitlistEntry,
  offerMinutes,
  statusesBefore,
  type Waitlist,
  type WaitlistEntry,
  waitlistTransitions,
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
  getTableColumns,
  gt,
  gte,
  inArray,
  isNull,
  lte,
  max,
  notExists,
  sql,
} from 'drizzle-orm';
import type { UserTenant } from '../auth/access.js';
import { createReservationToken } from '../auth/reservation-token.js';
import { readFreeTables, stay } from '../bookings/free-tables.js';
import { bookableSlots } from '../bookings/slots.js';
import { CodedException } from '../common/coded.exception.js';
import { violates } from '../common/database-errors.js';
import { DATABASE } from '../common/database.module.js';
import { lockTable } from '../common/table-lock.js';
import { ENV, type Env } from '../config/env.js';
import { OutboxService, tellIn } from '../outbox/outbox.service.js';
import { readSchedule } from '../restaurants/schedule.js';

const { reservations, restaurants, tables, waitlistEntries } = schema;

/** Time to read the email, accept and get there. */
const noticeMinutes = 30;

type Entry = typeof waitlistEntries.$inferSelect;

@Injectable()
export class WaitlistService implements OnModuleInit {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
    private readonly outbox: OutboxService,
  ) {}

  onModuleInit() {
    this.outbox.on('waitlist.check', ({ restaurantId }) =>
      this.check(restaurantId),
    );
  }

  async join(
    tenant: UserTenant,
    restaurantId: string,
    { date, from, until, partySize, locale, details }: NewWaitlistEntry,
  ): Promise<WaitlistEntry> {
    try {
      return await this.outbox.change(tenant, async (tx, tell) => {
        const window = {
          date,
          startsFrom: new Date(from),
          startsUntil: new Date(until),
        };
        const starts = await readStarts(tx, restaurantId, window);
        const [largest] = await tx
          .select({ seats: max(tables.seats) })
          .from(tables)
          .where(
            and(
              eq(tables.restaurantId, restaurantId),
              isNull(tables.removedAt),
            ),
          );
        if (starts.length === 0 || partySize > (largest?.seats ?? 0)) {
          throw new CodedException(409, 'NOT_BOOKABLE');
        }
        const [added] = await tx
          .insert(waitlistEntries)
          .values({
            ...window,
            restaurantId,
            userId: tenant.userId,
            partySize,
            locale,
            guestName: details.name,
            guestEmail: details.email,
            guestPhone: details.phone,
            note: details.note,
          })
          .returning({ id: waitlistEntries.id });
        await tell(restaurantId, 'waitlist.check');
        const own = await this.readOwn(tx, tenant.userId);
        return own.find(({ id }) => id === added!.id)!;
      });
    } catch (error) {
      if (violates(error, 'waitlist_entries_one_a_day')) {
        throw new CodedException(409, 'ALREADY_WAITING');
      }
      throw error;
    }
  }

  listOwn(tenant: UserTenant): Promise<Waitlist> {
    return withTenant(this.db, tenant, async (tx) => ({
      items: await this.readOwn(tx, tenant.userId),
    }));
  }

  async leave(tenant: UserTenant, id: string) {
    await withTenant(this.db, tenant, async (tx) => {
      const isThisEntry = and(
        eq(waitlistEntries.id, id),
        eq(waitlistEntries.userId, tenant.userId),
      );
      const left = await tx
        .update(waitlistEntries)
        .set({ status: 'cancelled' })
        .where(
          and(
            isThisEntry,
            inArray(
              waitlistEntries.status,
              statusesBefore(waitlistTransitions, 'cancelled'),
            ),
          ),
        )
        .returning({ id: waitlistEntries.id });
      if (left.length > 0) return;
      const [entry] = await tx
        .select({ status: waitlistEntries.status })
        .from(waitlistEntries)
        .where(isThisEntry);
      if (!entry) throw new NotFoundException();
      if (entry.status !== 'cancelled') {
        throw new CodedException(409, 'WRONG_STATUS');
      }
    });
  }

  /** Holds that run out free tables without any event, so somebody has to look now and then. */
  async checkAll() {
    const waiting = await this.db
      .selectDistinct({ restaurantId: waitlistEntries.restaurantId })
      .from(waitlistEntries)
      .where(inArray(waitlistEntries.status, ['waiting', 'offered']));
    for (const { restaurantId } of waiting) await this.check(restaurantId);
  }

  /** Offers free tables to those who have waited the longest. Everyone gets one offer. */
  private async check(restaurantId: string) {
    await this.db.transaction((tx) => expireEntries(tx, restaurantId));
    let next;
    while ((next = await this.findNext(restaurantId))) {
      const { entry, offer } = next;
      await this.db.transaction((tx) => offerTable(tx, entry, offer));
    }
    this.outbox.processSoon();
  }

  /**
   * All guests are compared on one snapshot. Otherwise a table that becomes free during the search
   * could go to someone further back in line.
   */
  private findNext(restaurantId: string) {
    return this.db.transaction(
      async (tx) => {
        const waiting = await tx
          .select(getTableColumns(waitlistEntries))
          .from(waitlistEntries)
          .innerJoin(
            restaurants,
            eq(restaurants.id, waitlistEntries.restaurantId),
          )
          .where(
            and(
              eq(waitlistEntries.restaurantId, restaurantId),
              eq(waitlistEntries.status, 'waiting'),
              eq(restaurants.isPublished, true),
            ),
          )
          .orderBy(asc(waitlistEntries.createdAt));
        for (const entry of waiting) {
          const offer = await findOffer(tx, entry);
          if (offer) return { entry, offer };
        }
        return undefined;
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }

  private async readOwn(
    tx: Transaction,
    userId: string,
  ): Promise<WaitlistEntry[]> {
    const rows = await tx
      .select({
        ...getTableColumns(waitlistEntries),
        restaurant: {
          slug: restaurants.slug,
          name: restaurants.name,
          timeZone: restaurants.timeZone,
        },
      })
      .from(waitlistEntries)
      .innerJoin(restaurants, eq(restaurants.id, waitlistEntries.restaurantId))
      .where(
        and(
          eq(waitlistEntries.userId, userId),
          inArray(waitlistEntries.status, ['waiting', 'offered']),
          gt(waitlistEntries.startsUntil, sql`now()`),
        ),
      )
      .orderBy(asc(waitlistEntries.startsFrom));
    return rows.map((row) => ({
      id: row.id,
      status: row.status,
      from: row.startsFrom.toISOString(),
      until: row.startsUntil.toISOString(),
      partySize: row.partySize,
      restaurant: row.restaurant,
      offerToken:
        row.status === 'offered'
          ? createReservationToken(
              this.env.BETTER_AUTH_SECRET,
              row.offeredReservationId!,
            )
          : null,
    }));
  }
}

/** The starts that suit the guest and leave them enough notice. */
async function readStarts(
  tx: Transaction,
  restaurantId: string,
  {
    date,
    startsFrom,
    startsUntil,
  }: Pick<Entry, 'date' | 'startsFrom' | 'startsUntil'>,
): Promise<string[]> {
  const schedule = await readSchedule(tx, restaurantId);
  const now = Temporal.Now.instant().add({ minutes: noticeMinutes });
  return bookableSlots(schedule, Temporal.PlainDate.from(date), now)
    .filter(
      ({ epochMilliseconds }) =>
        epochMilliseconds >= startsFrom.getTime() &&
        epochMilliseconds <= startsUntil.getTime(),
    )
    .map((slot) => slot.toInstant().toString());
}

/** Ends offers whose table is no longer held, and waits that can't succeed any more. */
async function expireEntries(tx: Transaction, restaurantId: string) {
  const isStillHeld = tx
    .select({ id: reservations.id })
    .from(reservations)
    .where(
      and(
        eq(reservations.id, waitlistEntries.offeredReservationId),
        eq(reservations.status, 'held'),
        gt(reservations.holdExpiresAt, sql`now()`),
      ),
    );
  await tx
    .update(waitlistEntries)
    .set({ status: 'expired' })
    .where(
      and(
        eq(waitlistEntries.restaurantId, restaurantId),
        eq(waitlistEntries.status, 'offered'),
        notExists(isStillHeld),
      ),
    );
  await tx
    .update(waitlistEntries)
    .set({ status: 'expired' })
    .where(
      and(
        eq(waitlistEntries.restaurantId, restaurantId),
        eq(waitlistEntries.status, 'waiting'),
        lte(
          waitlistEntries.startsUntil,
          sql`now() + make_interval(mins => ${noticeMinutes})`,
        ),
      ),
    );
}

/** The earliest free time that suits the guest, at the smallest table that is large enough. */
async function findOffer(
  tx: Transaction,
  { restaurantId, partySize, ...window }: Entry,
) {
  const starts = await readStarts(tx, restaurantId, window);
  const suitable = await tx
    .select({ id: tables.id })
    .from(tables)
    .where(
      and(eq(tables.restaurantId, restaurantId), gte(tables.seats, partySize)),
    )
    .orderBy(asc(tables.seats), asc(tables.id));
  const free = await readFreeTables(tx, restaurantId, starts);
  const [offer] = starts.flatMap((startsAt, index) => {
    const table = suitable.find(({ id }) => free[index]!.includes(id));
    return table ? [{ startsAt, tableId: table.id }] : [];
  });
  return offer;
}

/** Locks the table, then the entry, like every other change to an offer. Someone may be faster. */
async function offerTable(
  tx: Transaction,
  entry: Entry,
  { startsAt, tableId }: { startsAt: string; tableId: string },
) {
  const { restaurantId } = entry;
  await lockTable(tx, tableId);
  const [free] = await readFreeTables(tx, restaurantId, [startsAt]);
  if (!free!.includes(tableId)) return;

  const [held] = await tx
    .insert(reservations)
    .values({
      restaurantId,
      tableId,
      userId: entry.userId,
      status: 'held',
      startsAt: new Date(startsAt),
      endsAt: sql`${startsAt}::timestamptz + ${stay}`,
      partySize: entry.partySize,
      holdExpiresAt: sql`now() + make_interval(mins => ${offerMinutes})`,
      locale: entry.locale,
      guestName: entry.guestName,
      guestEmail: entry.guestEmail,
      guestPhone: entry.guestPhone,
      note: entry.note,
    })
    .returning({
      id: reservations.id,
      holdExpiresAt: reservations.holdExpiresAt,
    });
  const { id: reservationId, holdExpiresAt } = held!;
  const offered = await tx
    .update(waitlistEntries)
    .set({ status: 'offered', offeredReservationId: reservationId })
    .where(
      and(
        eq(waitlistEntries.id, entry.id),
        eq(waitlistEntries.userId, entry.userId),
        eq(waitlistEntries.status, 'waiting'),
      ),
    )
    .returning({ id: waitlistEntries.id });
  if (offered.length === 0) {
    // The guest has left or signed in meanwhile
    await tx.delete(reservations).where(eq(reservations.id, reservationId));
    return;
  }
  const tell = tellIn(tx);
  await tell(restaurantId, 'waitlist.offered', { reservationId });
  await tell(restaurantId, 'waitlist.check', {}, holdExpiresAt!);
}
