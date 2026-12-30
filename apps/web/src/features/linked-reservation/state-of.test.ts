import { describe, expect, it } from 'vitest';
import { stateOf } from './state-of';

const reservation = {
  status: 'confirmed' as const,
  deposit: null,
  startsAt: '2026-05-01T17:00:00Z',
  endsAt: '2026-05-01T19:00:00Z',
  holdExpiresAt: null,
};
const returned = {
  amount: { amount: 600_000, currency: 'HUF' as const },
  status: 'returned' as const,
};
const at = (time: string) => new Date(`2026-05-01T${time}:00Z`);

describe('stateOf', () => {
  it('is over when the visit ends, not when it starts', () => {
    expect(stateOf(reservation, at('17:05'))).toBe('confirmed');
    expect(stateOf(reservation, at('19:00'))).toBe('over');
  });

  it('notices that a hold ran out', () => {
    const held = {
      ...reservation,
      status: 'held' as const,
      holdExpiresAt: '2026-05-01T16:00:00Z',
    };
    expect(stateOf(held, at('15:59'))).toBe('held');
    expect(stateOf(held, at('16:00'))).toBe('expired');
  });

  it('says that the table is gone only if the payment came too late', () => {
    const now = at('16:00');
    const late = { ...reservation, status: 'expired' as const };
    expect(stateOf({ ...late, deposit: returned }, now)).toBe('returned');
    const unused = { ...reservation, status: 'completed' as const };
    expect(stateOf({ ...unused, deposit: returned }, now)).toBe('over');
  });
});
