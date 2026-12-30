import { describe, expect, it } from 'vitest';
import {
  bookingStarts,
  haveOverlap,
  openSpans,
  openState,
  type Schedule,
} from './opening-hours.js';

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

const starts = (date: string, changes: Partial<Schedule> = {}) =>
  bookingStarts({ ...schedule, ...changes }, Temporal.PlainDate.from(date)).map(
    (start) =>
      start.toString({ smallestUnit: 'minute', timeZoneName: 'never' }),
  );

describe('bookingStarts', () => {
  it('ends every stay by closing time, also after midnight', () => {
    expect(starts('2027-01-15')).toEqual([
      '2027-01-15T11:30+01:00',
      '2027-01-15T12:00+01:00',
      '2027-01-15T12:30+01:00',
      '2027-01-15T13:00+01:00',
      ...['18:00', '18:30', '19:00', '19:30', '20:00', '20:30'].map(
        (time) => `2027-01-15T${time}+01:00`,
      ),
      ...['21:00', '21:30', '22:00', '22:30', '23:00', '23:30'].map(
        (time) => `2027-01-15T${time}+01:00`,
      ),
      '2027-01-16T00:00+01:00',
    ]);
  });

  it('is empty on closed days and for periods shorter than a stay', () => {
    expect(starts('2027-01-22')).toEqual([]);
    expect(
      starts('2027-01-15', {
        openingHours: [{ weekday: 5, opens: '12:00', closes: '13:30' }],
      }),
    ).toEqual([]);
  });

  it('counts real hours when the clocks change', () => {
    const night = {
      openingHours: [{ weekday: 6, opens: '23:00', closes: '04:00' }],
    };
    expect(starts('2027-03-27', night)).toEqual([
      '2027-03-27T23:00+01:00',
      '2027-03-27T23:30+01:00',
      '2027-03-28T00:00+01:00',
      '2027-03-28T00:30+01:00',
      '2027-03-28T01:00+01:00',
    ]);
    expect(starts('2027-10-30', night)).toHaveLength(9);
  });
});

const period = (weekday: number, opens: string, closes: string) => ({
  weekday,
  opens,
  closes,
});

describe('haveOverlap', () => {
  it.each([
    [[period(1, '11:00', '15:00'), period(1, '14:59', '22:00')]],
    [[period(2, '01:00', '05:00'), period(1, '18:00', '02:00')]],
    [[period(1, '01:00', '05:00'), period(7, '18:00', '02:00')]],
    [[period(3, '10:00', '22:00'), period(3, '12:00', '13:00')]],
  ])('finds periods that share a minute: %j', (periods) => {
    expect(haveOverlap(periods)).toBe(true);
  });

  it.each([
    [[]],
    [[period(1, '00:00', '00:00')]],
    [[period(1, '11:00', '15:00'), period(1, '15:00', '22:00')]],
    [[period(7, '18:00', '02:00'), period(1, '02:00', '05:00')]],
    [[1, 2, 3, 4, 5, 6, 7].map((day) => period(day, '00:00', '00:00'))],
  ])('allows %j', (periods) => {
    expect(haveOverlap(periods)).toBe(false);
  });
});
