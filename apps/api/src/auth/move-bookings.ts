import { type Database, schema, type Transaction } from '@smartdine/db';
import { eq, sql } from 'drizzle-orm';

const { reservations, waitlistEntries } = schema;

/** Moves what a visitor reserved without signing in to the account they have now signed in to. */
export function moveBookings(db: Database, from: string, to: string) {
  return db.transaction(async (tx) => {
    const moveReservations = () =>
      tx
        .update(reservations)
        .set({ userId: to })
        .where(eq(reservations.userId, from));
    // Reservations are locked before entries, like when a guest answers an offer
    await moveReservations();
    // An account waits once for the same day, and a table that is already offered comes first
    await dropRepeated(tx, {
      of: to,
      statuses: ['waiting'],
      when: ['offered'],
      by: from,
    });
    await dropRepeated(tx, {
      of: from,
      statuses: ['waiting', 'offered'],
      when: ['waiting', 'offered'],
      by: to,
    });
    await tx
      .update(waitlistEntries)
      .set({ userId: to })
      .where(eq(waitlistEntries.userId, from));
    // An offer may have been made while this waited for its entry
    await moveReservations();
  });
}

interface Repeated {
  of: string;
  statuses: string[];
  /** The entry is dropped if this other account has one in these statuses. */
  by: string;
  when: string[];
}

async function dropRepeated(
  tx: Transaction,
  { of, statuses, by, when }: Repeated,
) {
  await tx.execute(sql`
    UPDATE waitlist_entries AS own
    SET status = 'cancelled', updated_at = now()
    FROM waitlist_entries AS other
    WHERE own.user_id = ${of}
      AND own.status = ANY(${sql.param(statuses)}::text[])
      AND other.user_id = ${by}
      AND other.status = ANY(${sql.param(when)}::text[])
      AND other.restaurant_id = own.restaurant_id
      AND other.date = own.date
  `);
}
