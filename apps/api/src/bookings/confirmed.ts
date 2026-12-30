import { schema, type Transaction } from '@smartdine/db';
import { and, eq } from 'drizzle-orm';
import type { Tell } from '../outbox/outbox.service.js';

const { reservations, waitlistEntries } = schema;

const reminderHours = 24;
const hour = 60 * 60 * 1000;

/** What follows when a reservation becomes confirmed, with or without a deposit. */
export async function tellConfirmed(
  tx: Transaction,
  tell: Tell,
  {
    id: reservationId,
    restaurantId,
    startsAt,
  }: Pick<typeof reservations.$inferSelect, 'id' | 'restaurantId' | 'startsAt'>,
) {
  await answerOffer(tx, reservationId, 'accepted');
  await tell(restaurantId, 'tables.changed');
  await tell(restaurantId, 'reservation.confirmed', { reservationId });
  const remindAt = startsAt.getTime() - reminderHours * hour;
  // Soon after the confirmation, a reminder would only repeat it
  if (remindAt - Date.now() < reminderHours * hour) return;
  await tell(
    restaurantId,
    'reservation.reminder',
    { reservationId },
    new Date(remindAt),
  );
}

/** Does nothing unless the waitlist offered this reservation. */
export async function answerOffer(
  tx: Transaction,
  reservationId: string,
  status: 'accepted' | 'declined',
) {
  await tx
    .update(waitlistEntries)
    .set({ status })
    .where(
      and(
        eq(waitlistEntries.offeredReservationId, reservationId),
        eq(waitlistEntries.status, 'offered'),
      ),
    );
}
