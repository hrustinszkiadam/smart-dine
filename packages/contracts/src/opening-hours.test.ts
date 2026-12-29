import { describe, expect, it } from 'vitest';
import { openSpans, openState, type Schedule } from './opening-hours.js';

const schedule: Schedule = {
  timeZone: 'Europe/Budapest',
  openingHours: [
    { weekday: 5, opens: '18:00', closes: '02:00' },
    { weekday: 5, opens: '11:30', closes: '15:00' },
    { weekday: 6, opens: '18:00', closes: '23:00' },
  ],
  closures: [{ date: '2027-01-22' }],
};
const at = (local: string) =>
  Temporal.PlainDateTime.from(local)
    .toZonedDateTime('Europe/Budapest')
    .toInstant();
const state = (local: string, changes: Partial<Schedule> = {}) => {
  const result = openState({ ...schedule, ...changes }, at(local));
  const time = result.isOpen ? result.closesAt : result.opensAt;
  return [
    result.isOpen,
    time?.toPlainDateTime().toString({ smallestUnit: 'minute' }) ?? null,
  ];
};

describe('openState', () => {
  it('handles two periods on one day', () => {
    expect(state('2027-01-15T12:00')).toEqual([true, '2027-01-15T15:00']);
    expect(state('2027-01-15T16:00')).toEqual([false, '2027-01-15T18:00']);
  });

  it('is open from the opening minute and closed from the closing minute', () => {
    expect(state('2027-01-15T11:30')).toEqual([true, '2027-01-15T15:00']);
    expect(state('2027-01-15T15:00')).toEqual([false, '2027-01-15T18:00']);
  });

  it('stays open past midnight', () => {
    expect(state('2027-01-16T01:59')).toEqual([true, '2027-01-16T02:00']);
    expect(state('2027-01-16T02:00')).toEqual([false, '2027-01-16T18:00']);
  });

  it('skips closed days', () => {
    expect(state('2027-01-22T12:00')).toEqual([false, '2027-01-23T18:00']);
  });

  it('keeps the night before a closed day', () => {
    expect(
      state('2027-01-16T01:00', { closures: [{ date: '2027-01-16' }] }),
    ).toEqual([true, '2027-01-16T02:00']);
  });

  it('has no next opening without opening hours', () => {
    expect(state('2027-01-15T12:00', { openingHours: [] })).toEqual([
      false,
      null,
    ]);
  });
});

const hoursOpen = (date: string) => {
  const [span] = openSpans(
    {
      ...schedule,
      openingHours: [{ weekday: 6, opens: '20:00', closes: '04:00' }],
    },
    Temporal.PlainDate.from(date),
  );
  return span!.opensAt.until(span!.closesAt).total('hours');
};

describe('openSpans', () => {
  it('follows the clock on the nights when it changes', () => {
    expect(hoursOpen('2027-03-20')).toBe(8);
    expect(hoursOpen('2027-03-27')).toBe(7);
    expect(hoursOpen('2027-10-30')).toBe(9);
  });
});
