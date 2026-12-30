import type { Reservation } from '@smartdine/contracts';
import { schema, type Transaction } from '@smartdine/db';
import { eq } from 'drizzle-orm';
import {
  describePaid,
  readDeposits,
  wantedDeposit,
} from '../payments/deposits.js';
import type { StripeService } from '../payments/stripe.service.js';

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
      depositPerGuest: restaurants.depositPerGuest,
      currency: restaurants.currency,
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

type SelectedRow = Awaited<ReturnType<typeof selectReservations>>[number];

/** With their deposits: the one that was paid, or else the one to pay. */
export async function readReservations(
  tx: Transaction,
  rows: SelectedRow[],
  stripe: StripeService,
): Promise<Reservation[]> {
  const deposits = await readDeposits(
    tx,
    rows.map(({ id }) => id),
  );
  return rows.map(({ depositPerGuest, currency, ...row }) => {
    const paid = deposits.get(row.id);
    const wanted = wantedDeposit({ depositPerGuest, currency }, row.partySize);
    const isWanted =
      (row.status === 'held' || row.status === 'expired') &&
      stripe.canTake(wanted);
    return {
      ...withIsoMoments(row),
      deposit: paid
        ? describePaid(paid)
        : isWanted
          ? { amount: wanted, status: 'due' }
          : null,
    };
  });
}
