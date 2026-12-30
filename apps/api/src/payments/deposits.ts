import type { Currency, Deposit } from '@smartdine/contracts';
import { schema, type Transaction } from '@smartdine/db';
import { and, eq, inArray, sql } from 'drizzle-orm';

const { payments } = schema;

export type PaidDeposit = Pick<
  typeof payments.$inferSelect,
  'amount' | 'returnedAmount' | 'currency'
>;

/** By reservation. Of a deposit that was paid twice, the one that wasn't sent back counts. */
export async function readDeposits(tx: Transaction, reservationIds: string[]) {
  const rows = await tx
    .select({
      reservationId: payments.reservationId,
      amount: payments.amount,
      returnedAmount: payments.returnedAmount,
      currency: payments.currency,
    })
    .from(payments)
    .where(
      and(
        inArray(payments.reservationId, reservationIds),
        eq(payments.status, 'paid'),
      ),
    )
    .orderBy(sql`${payments.returnedAmount} = ${payments.amount} DESC`);
  return new Map<string, PaidDeposit>(
    rows.map(({ reservationId, ...deposit }) => [reservationId!, deposit]),
  );
}

export const describePaid = ({
  amount,
  currency,
  returnedAmount,
}: PaidDeposit): Deposit => ({
  amount: { amount, currency },
  status: returnedAmount === amount ? 'returned' : 'paid',
});

export const wantedDeposit = (
  {
    depositPerGuest,
    currency,
  }: { depositPerGuest: number | null; currency: Currency },
  partySize: number,
) => ({ amount: (depositPerGuest ?? 0) * partySize, currency });
