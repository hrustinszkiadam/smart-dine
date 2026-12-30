import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  AddedClosure,
  ClosureInput,
  OpeningHoursInput,
} from '@smartdine/contracts';
import { type Database, schema, withTenant } from '@smartdine/db';
import { and, count, eq, gte, inArray, lt } from 'drizzle-orm';
import type { Actor } from '../auth/access.js';
import { CodedException } from '../common/coded.exception.js';
import { DATABASE } from '../common/database.module.js';
import { record } from '../kiosk/audit.js';
import { startEditing } from './edit.js';

const { closures, openingHours, reservations } = schema;

@Injectable()
export class HoursService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async replace(actor: Actor, { openingHours: periods }: OpeningHoursInput) {
    const { restaurantId } = actor;
    await withTenant(this.db, actor, async (tx) => {
      await startEditing(tx, restaurantId);
      await tx
        .delete(openingHours)
        .where(eq(openingHours.restaurantId, restaurantId));
      if (periods.length > 0) {
        await tx
          .insert(openingHours)
          .values(periods.map((period) => ({ ...period, restaurantId })));
      }
      await record(tx, actor, 'hours.changed', restaurantId);
    });
  }

  /** Closing a day again only replaces the reason. */
  close(actor: Actor, { date, reason }: ClosureInput): Promise<AddedClosure> {
    const { restaurantId } = actor;
    return withTenant(this.db, actor, async (tx) => {
      const { defaultLocale, timeZone } = await startEditing(tx, restaurantId);
      if (reason && !reason[defaultLocale]) {
        throw new CodedException(400, 'VALIDATION_FAILED');
      }
      const day = Temporal.PlainDate.from(date);
      const midnight = (of: Temporal.PlainDate) =>
        new Date(of.toZonedDateTime(timeZone).epochMilliseconds);
      const [added] = await tx
        .insert(closures)
        .values({ restaurantId, date, reason })
        .onConflictDoUpdate({
          target: [closures.restaurantId, closures.date],
          set: { reason },
        })
        .returning({ id: closures.id });
      await record(tx, actor, 'closure.added', added!.id, { date });
      const [expected] = await tx
        .select({ reservations: count() })
        .from(reservations)
        .where(
          and(
            eq(reservations.restaurantId, restaurantId),
            inArray(reservations.status, ['confirmed', 'seated']),
            gte(reservations.startsAt, midnight(day)),
            lt(reservations.startsAt, midnight(day.add({ days: 1 }))),
          ),
        );
      return expected!;
    });
  }

  async reopen(actor: Actor, date: string) {
    const { restaurantId } = actor;
    await withTenant(this.db, actor, async (tx) => {
      await startEditing(tx, restaurantId);
      const [removed] = await tx
        .delete(closures)
        .where(
          and(eq(closures.restaurantId, restaurantId), eq(closures.date, date)),
        )
        .returning({ id: closures.id });
      if (!removed) throw new NotFoundException();
      await record(tx, actor, 'closure.removed', removed.id, { date });
    });
  }
}
