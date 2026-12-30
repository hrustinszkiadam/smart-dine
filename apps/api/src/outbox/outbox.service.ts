import { Inject, Injectable, Logger } from '@nestjs/common';
import { type LiveEvent, liveEvents } from '@smartdine/contracts';
import {
  type Database,
  schema,
  type Tenant,
  type Transaction,
  withTenant,
} from '@smartdine/db';
import { waitUntil } from '@vercel/functions';
import { and, asc, eq, inArray, isNull, lt, lte, sql } from 'drizzle-orm';
import { DATABASE } from '../common/database.module.js';
import { describeError } from '../common/describe-error.js';
import { LiveGateway } from '../live/live.gateway.js';

const { outbox } = schema;

const maxAttempts = 8;
const batchSize = 20;

type Event = typeof outbox.$inferSelect;
/** Saves an event that is handled once the transaction has succeeded. */
export type Tell = (restaurantId: string, event: LiveEvent) => Promise<void>;

/** Handles events with the connection's own role, because requests may only add them. */
@Injectable()
export class OutboxService {
  private readonly logger = new Logger(OutboxService.name);

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly live: LiveGateway,
  ) {}

  /** Saves a change together with its events, and handles those without delaying the answer. */
  async change<T>(
    tenant: Tenant,
    work: (tx: Transaction, tell: Tell) => Promise<T>,
  ): Promise<T> {
    let hasEvents = false;
    const result = await withTenant(this.db, tenant, (tx) =>
      work(tx, async (restaurantId, type) => {
        await tx.insert(outbox).values({ restaurantId, type });
        hasEvents = true;
      }),
    );
    if (hasEvents) this.processSoon();
    return result;
  }

  /** Handles everything that is due without delaying the answer. */
  processSoon() {
    waitUntil(
      this.process().catch((error: unknown) =>
        this.logger.error('Events have to wait', describeError(error)),
      ),
    );
  }

  /** Handles everything that is due. */
  async process() {
    let events: Event[];
    do {
      events = await this.claim();
      await Promise.all(events.map((event) => this.handle(event)));
    } while (events.length === batchSize);
  }

  /** Plans the next attempt first, so an event whose process dies comes up again. */
  private claim() {
    const due = this.db
      .select({ id: outbox.id })
      .from(outbox)
      .where(
        and(
          isNull(outbox.processedAt),
          lte(outbox.availableAt, sql`now()`),
          lt(outbox.attempts, maxAttempts),
        ),
      )
      .orderBy(asc(outbox.availableAt))
      .limit(batchSize)
      .for('update', { skipLocked: true });
    return this.db
      .update(outbox)
      .set({
        attempts: sql`${outbox.attempts} + 1`,
        availableAt: sql`now() + make_interval(mins => (2 ^ ${outbox.attempts})::int)`,
      })
      .where(inArray(outbox.id, due))
      .returning();
  }

  private async handle(event: Event) {
    try {
      await this.deliver(event);
      await this.db
        .update(outbox)
        .set({ processedAt: sql`now()`, lastError: null })
        .where(eq(outbox.id, event.id));
    } catch (error) {
      this.logger.error(`Event ${event.id} failed`, describeError(error));
      await this.db
        .update(outbox)
        .set({ lastError: describeError(error) })
        .where(eq(outbox.id, event.id));
    }
  }

  private async deliver({ restaurantId, type }: Event) {
    const event = liveEvents.find((name) => name === type);
    if (!event) throw new Error(`Nothing handles ${type}`);
    await this.live.send(restaurantId, event);
  }
}
