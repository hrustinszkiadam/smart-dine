import { createHmac, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  type Demo,
  demoHours,
  type Locale,
  maxDemos,
} from '@smartdine/contracts';
import {
  type Database,
  demoRestaurant,
  insertRestaurant,
  schema,
  type Transaction,
  withTenant,
} from '@smartdine/db';
import { and, asc, count, eq, gt, inArray, isNotNull, sql } from 'drizzle-orm';
import { CodedException } from '../common/coded.exception.js';
import { DATABASE } from '../common/database.module.js';
import { lock } from '../common/table-lock.js';
import { ENV, type Env } from '../config/env.js';
import { demoEmployees, demoTable, insertEvening } from './evening.js';

const {
  employees,
  memberships,
  reservations,
  restaurants,
  ticketItems,
  tickets,
} = schema;

const isRunning = gt(restaurants.demoExpiresAt, sql`now()`);

/** Creating and removing whole restaurants needs the connection's own role. */
@Injectable()
export class DemoService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
  ) {}

  find(userId: string): Promise<Demo | null> {
    return withTenant(this.db, { userId, restaurantId: null }, async (tx) => {
      const [restaurant] = await tx
        .select({
          id: restaurants.id,
          slug: restaurants.slug,
          expiresAt: restaurants.demoExpiresAt,
        })
        .from(restaurants)
        .innerJoin(memberships, eq(memberships.restaurantId, restaurants.id))
        .where(and(eq(memberships.userId, userId), isRunning));
      if (!restaurant) return null;
      const { id: restaurantId, slug, expiresAt } = restaurant;
      await tx.execute(
        sql`SELECT set_config('app.restaurant_id', ${restaurantId}, true)`,
      );
      return {
        restaurantId,
        slug,
        expiresAt: expiresAt!.toISOString(),
        table: { label: demoTable, token: this.tokenOf(restaurantId) },
        employees: demoEmployees,
        done: await readProgress(tx, userId, restaurantId),
      };
    });
  }

  create(userId: string, locale: Locale) {
    return this.db.transaction(async (tx) => {
      // Also keeps two requests of one visitor from creating two
      await lock(tx, 'demos');
      const [current] = await tx
        .select({ restaurantId: restaurants.id, employeeId: employees.id })
        .from(restaurants)
        .innerJoin(memberships, eq(memberships.restaurantId, restaurants.id))
        .innerJoin(employees, eq(employees.restaurantId, restaurants.id))
        .where(and(eq(memberships.userId, userId), isRunning))
        .orderBy(asc(employees.name))
        .limit(1);
      return current ?? this.add(tx, userId, locale);
    });
  }

  reset(userId: string, locale: Locale) {
    return this.db.transaction(async (tx) => {
      await lock(tx, 'demos');
      const own = tx
        .select({ id: memberships.restaurantId })
        .from(memberships)
        .where(eq(memberships.userId, userId));
      await tx
        .delete(restaurants)
        .where(
          and(
            isNotNull(restaurants.demoExpiresAt),
            inArray(restaurants.id, own),
          ),
        );
      return this.add(tx, userId, locale);
    });
  }

  private async add(tx: Transaction, userId: string, locale: Locale) {
    const [running] = await tx
      .select({ total: count() })
      .from(restaurants)
      .where(isRunning);
    if (running!.total >= maxDemos) throw new CodedException(503, 'DEMO_BUSY');

    const slug = `demo-${randomBytes(8).toString('hex')}`;
    const restaurantId = await insertRestaurant(tx, demoRestaurant(slug), {
      isPublished: false,
      demoExpiresAt: new Date(Date.now() + demoHours * 60 * 60 * 1000),
    });
    if (!restaurantId) throw new Error(`The slug ${slug} is taken`);
    await tx
      .insert(memberships)
      .values({ userId, restaurantId, role: 'owner' });
    const employeeId = await insertEvening(tx, {
      restaurantId,
      locale,
      secret: this.env.BETTER_AUTH_SECRET,
      tableToken: this.tokenOf(restaurantId),
    });
    return { restaurantId, employeeId };
  }

  /** Calculated and not random, so that the page can show the code again after a reload. */
  private tokenOf(restaurantId: string) {
    return createHmac('sha256', this.env.BETTER_AUTH_SECRET)
      .update(`demo-table\n${restaurantId}`)
      .digest('base64url');
  }
}

async function readProgress(
  tx: Transaction,
  userId: string,
  restaurantId: string,
): Promise<Demo['done']> {
  const [booking] = await tx
    .select({ id: reservations.id })
    .from(reservations)
    .where(
      and(
        eq(reservations.restaurantId, restaurantId),
        eq(reservations.userId, userId),
        isNotNull(reservations.confirmedAt),
      ),
    )
    .limit(1);
  const ordered = await tx
    .selectDistinct({ status: ticketItems.status })
    .from(ticketItems)
    .innerJoin(tickets, eq(tickets.id, ticketItems.ticketId))
    .where(
      and(eq(tickets.restaurantId, restaurantId), eq(tickets.source, 'guest')),
    );
  const isCooked = ordered.some(({ status }) =>
    ['ready', 'served'].includes(status),
  );
  return [
    ...(booking ? (['booked'] as const) : []),
    ...(ordered.length > 0 ? (['ordered'] as const) : []),
    ...(isCooked ? (['cooked'] as const) : []),
  ];
}
