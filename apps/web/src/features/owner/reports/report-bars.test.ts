import type { Report } from '@smartdine/contracts';
import { expect, it } from 'vitest';
import { barsOf, hoursOf } from './report-bars';

const days = (from: string, count: number): Report['days'] =>
  Array.from({ length: count }, (_, index) => ({
    date: Temporal.PlainDate.from(from).add({ days: index }).toString(),
    guests: 2,
    revenue: 100,
  }));

it('has a bar for each day of a month', () => {
  expect(barsOf(days('2026-03-01', 31))).toHaveLength(31);
});

it('has weeks from Monday to Sunday for a quarter', () => {
  // 4 March 2026 is a Wednesday
  const bars = barsOf(days('2026-03-04', 90));
  expect(bars[0]).toEqual({
    from: '2026-03-04',
    until: '2026-03-08',
    guests: 10,
    revenue: 500,
  });
  expect(bars[1]).toMatchObject({ from: '2026-03-09', until: '2026-03-15' });
});

it('has months for a year, and loses no guest', () => {
  const bars = barsOf(days('2025-12-30', 365));
  expect(bars).toHaveLength(13);
  expect(bars[1]).toMatchObject({ from: '2026-01-01', until: '2026-01-31' });
  expect(bars.reduce((sum, { guests }) => sum + guests, 0)).toBe(730);
});

it('puts the hours after midnight last', () => {
  const hours = [0, 12, 23, 18, 12].map((hour, index) => ({
    weekday: index + 1,
    hour,
    guests: 2,
  }));
  expect(hoursOf({ hours } as Report)).toEqual([12, 18, 23, 0]);
});
