import type { Reservation } from '@smartdine/contracts';

/** What the page says about a reservation. */
export function stateOf(
  {
    status,
    deposit,
    startsAt,
    endsAt,
    holdExpiresAt,
  }: Pick<
    Reservation,
    'status' | 'deposit' | 'startsAt' | 'endsAt' | 'holdExpiresAt'
  >,
  now: Date,
) {
  const isPast = (moment: string) => Date.parse(moment) <= now.getTime();
  switch (status) {
    case 'cancelled':
      return 'cancelled';
    case 'confirmed':
    case 'seated':
      return isPast(endsAt) ? 'over' : 'confirmed';
    case 'held':
    case 'expired':
      if (deposit?.status === 'returned') return 'returned';
      if (isPast(startsAt)) return 'over';
      return holdExpiresAt && !isPast(holdExpiresAt) ? 'held' : 'expired';
    default:
      return 'over';
  }
}
