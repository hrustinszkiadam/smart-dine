import { Injectable } from '@nestjs/common';
import { type FloorPlanChange, isInsideRoom } from '@smartdine/contracts';
import { schema, type Transaction } from '@smartdine/db';
import { and, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm';
import type { Actor } from '../auth/access.js';
import { CodedException } from '../common/coded.exception.js';
import { violates } from '../common/database-errors.js';
import { lockTable } from '../common/table-lock.js';
import { record } from '../kiosk/audit.js';
import { OutboxService } from '../outbox/outbox.service.js';
import { startEditing } from './edit.js';

const { reservations, tables } = schema;

@Injectable()
export class FloorPlanService {
  constructor(private readonly outbox: OutboxService) {}

  async change(actor: Actor, { added, changed, removed }: FloorPlanChange) {
    const { restaurantId } = actor;
    try {
      await this.outbox.change(actor, async (tx, tell) => {
        const { room } = await startEditing(tx, restaurantId);
        if (![...added, ...changed].every((table) => isInsideRoom(room, table)))
          throw new CodedException(400, 'VALIDATION_FAILED');

        const current = await tx
          .select()
          .from(tables)
          .where(
            and(
              eq(tables.restaurantId, restaurantId),
              isNull(tables.removedAt),
            ),
          );
        const labels = new Map(current.map(({ id, label }) => [id, label]));
        const touched = [...changed.map(({ id }) => id), ...removed];
        if (
          new Set(touched).size !== touched.length ||
          !touched.every((id) => labels.has(id))
        ) {
          throw new CodedException(409, 'OUTDATED');
        }

        for (const id of removed.toSorted()) await removeTable(tx, id);
        // Two tables may swap their labels, so the old ones make room first
        if (changed.length > 0) {
          await tx
            .update(tables)
            .set({ label: sql`${tables.id}::text` })
            .where(
              inArray(
                tables.id,
                changed.map(({ id }) => id),
              ),
            );
        }
        for (const { id, ...table } of changed) {
          await tx.update(tables).set(table).where(eq(tables.id, id));
        }
        if (added.length > 0) {
          await tx
            .insert(tables)
            .values(added.map((table) => ({ ...table, restaurantId })));
        }
        await record(tx, actor, 'floor_plan.changed', restaurantId, {
          added: added.map(({ label }) => label),
          changed: changed.map(({ label }) => label),
          removed: removed.map((id) => labels.get(id)!),
        });
        await tell(restaurantId, 'tables.changed');
        await tell(restaurantId, 'waitlist.check');
      });
    } catch (error) {
      // The editor doesn't send a label twice, so someone else has just used it
      if (violates(error, 'tables_label')) {
        throw new CodedException(409, 'OUTDATED');
      }
      throw error;
    }
  }
}

async function removeTable(tx: Transaction, id: string) {
  await lockTable(tx, id);
  const [expected] = await tx
    .select({ id: reservations.id })
    .from(reservations)
    .where(
      and(
        eq(reservations.tableId, id),
        or(
          eq(reservations.status, 'seated'),
          and(
            inArray(reservations.status, ['held', 'confirmed']),
            gt(reservations.endsAt, sql`now()`),
          ),
        ),
      ),
    )
    .limit(1);
  if (expected) throw new CodedException(409, 'TABLE_IN_USE');
  // A guest could still confirm a hold that ran out
  await tx
    .update(reservations)
    .set({ status: 'cancelled' })
    .where(
      and(eq(reservations.tableId, id), eq(reservations.status, 'expired')),
    );
  await tx
    .update(tables)
    .set({ removedAt: sql`now()` })
    .where(eq(tables.id, id));
}
