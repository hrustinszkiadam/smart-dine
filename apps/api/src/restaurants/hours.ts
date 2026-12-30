import { schema, type Transaction } from '@smartdine/db';
import { and, asc, eq, gte } from 'drizzle-orm';

const { closures, openingHours } = schema;

/** The weekly opening hours, and the closed days from today on. */
export async function readHours(
  tx: Transaction,
  { id, timeZone }: { id: string; timeZone: string },
) {
  const today = Temporal.Now.plainDateISO(timeZone).toString();
  const hours = await tx
    .select()
    .from(openingHours)
    .where(eq(openingHours.restaurantId, id))
    .orderBy(asc(openingHours.weekday), asc(openingHours.opens));
  const closed = await tx
    .select({ date: closures.date, reason: closures.reason })
    .from(closures)
    .where(and(eq(closures.restaurantId, id), gte(closures.date, today)))
    .orderBy(asc(closures.date));

  return {
    openingHours: hours.map(({ weekday, opens, closes }) => ({
      weekday,
      opens: toMinutes(opens),
      closes: toMinutes(closes),
    })),
    closures: closed,
  };
}

function toMinutes(time: string) {
  return time.slice(0, 5);
}
