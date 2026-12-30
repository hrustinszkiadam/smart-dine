import type { Schedule } from '@smartdine/contracts';
import { describe, expect, it } from 'vitest';
import { bookableSlots, isBookable } from './slots.js';

const schedule: Schedule = {
  timeZone: 'Europe/Budapest',
  // Friday evening into the night
  openingHours: [{ weekday: 5, opens: '20:00', closes: '02:30' }],
  closures: [],
};
const at = (time: string) => Temporal.Instant.from(`${time}+01:00`);
const now = at('2027-01-15T21:10');
const times = (date: string) =>
  bookableSlots(schedule, Temporal.PlainDate.from(date), now).map((slot) =>
    slot.toPlainTime().toString({ smallestUnit: 'minute' }),
  );

describe('bookableSlots', () => {
  it('leaves out the times that have passed', () => {
    expect(times('2027-01-15')).toEqual([
      '21:30',
      '22:00',
      '22:30',
      '23:00',
      '23:30',
      '00:00',
      '00:30',
    ]);
  });

  it('covers two weeks from today', () => {
    expect(times('2027-01-22')).toHaveLength(10);
    expect(times('2027-01-29')).toEqual([]);
  });
});

describe('isBookable', () => {
  it.each([
    ['a listed time', '2027-01-15T21:30', true],
    ['a time after midnight', '2027-01-16T00:30', true],
    ['a time that has passed', '2027-01-15T21:00', false],
    ['a time between two slots', '2027-01-15T21:45', false],
    ['a stay that would end after closing', '2027-01-16T01:00', false],
    ['a day beyond the window', '2027-01-29T21:30', false],
  ])('answers for %s', (_name, startsAt, expected) => {
    expect(isBookable(schedule, at(startsAt), now)).toBe(expected);
  });
});
