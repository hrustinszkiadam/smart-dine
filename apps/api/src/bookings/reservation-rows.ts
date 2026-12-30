import type { Reservation } from '@smartdine/contracts';
import { schema, type Transaction } from '@smartdine/db';
import { eq } from 'drizzle-orm';

const { reservations, restaurants, tables } = schema;

export function selectReservations(tx: Transaction) {
  return tx
    .select({
      id: reservations.id,
      status: reservations.status,
      startsAt: reservations.startsAt,
      endsAt: reservations.endsAt,
      partySize: reservations.partySize,
      holdExpiresAt: reservations.holdExpiresAt,
      table: { id: tables.id, label: tables.label },
      restaurant: {
        slug: restaurants.slug,
        name: restaurants.name,
        city: restaurants.city,
        address: restaurants.address,
        postalCode: restaurants.postalCode,
        timeZone: restaurants.timeZone,
        photo: restaurants.photo,
      },
    })
    .from(reservations)
    .innerJoin(restaurants, eq(restaurants.id, reservations.restaurantId))
    .innerJoin(tables, eq(tables.id, reservations.tableId))
    .$dynamic();
}

interface Moments {
  startsAt: Date;
  endsAt: Date;
  holdExpiresAt: Date | null;
}

export function withIsoMoments<Row extends Moments>(row: Row) {
  return {
    ...row,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    holdExpiresAt: row.holdExpiresAt?.toISOString() ?? null,
  };
}

export async function findReservation(
  tx: Transaction,
  id: string,
): Promise<Reservation | undefined> {
  const [row] = await selectReservations(tx).where(eq(reservations.id, id));
  return row && withIsoMoments(row);
}
