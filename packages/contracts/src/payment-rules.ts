import type { Currency, Money } from './money.js';

/** A deposit goes back in full until this long before the reservation. */
export const freeCancellationHours = 24;

export const isDepositReturned = (startsAt: Date, now: Date) =>
  startsAt.getTime() - now.getTime() >= freeCancellationHours * 60 * 60 * 1000;

/** A little above the least that Stripe accepts: 175 HUF and 0.50 EUR. */
const leastOnline: Record<Currency, number> = { HUF: 30_000, EUR: 100 };

export const isPayableOnline = ({ amount, currency }: Money) =>
  amount >= leastOnline[currency];

/** The part of a deposit that a bill doesn't use up. */
export const unusedDeposit = (total: number, deposit: number) =>
  Math.max(0, deposit - total);
