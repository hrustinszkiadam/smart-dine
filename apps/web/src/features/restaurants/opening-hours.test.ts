import { openState, type OpeningPeriod } from '@smartdine/contracts';
import { describe, expect, it } from 'vitest';
import { openStateAt } from './open-state';
import { groupOpeningHours, upcomingSpans } from './opening-hours';

const on = (weekdays: number[], opens: string, closes: string) =>
  weekdays.map((weekday): OpeningPeriod => ({ weekday, opens, closes }));

describe('groupOpeningHours', () => {
  it('joins neighboring days with the same hours and names the closed ones', () => {
    expect(
      groupOpeningHours([
        ...on([2, 3, 4, 7], '12:00', '22:00'),
        ...on([5, 6], '12:00', '01:00'),
      ]),
    ).toEqual([
      { from: 1, to: 1, periods: [] },
      { from: 2, to: 4, periods: [{ opens: '12:00', closes: '22:00' }] },
      { from: 5, to: 6, periods: [{ opens: '12:00', closes: '01:00' }] },
      { from: 7, to: 7, periods: [{ opens: '12:00', closes: '22:00' }] },
    ]);
  });

  it('keeps two periods a day in order', () => {
    const week = [1, 2, 3, 4, 5, 6, 7];
    expect(
      groupOpeningHours([
        ...on(week, '18:00', '23:00'),
        ...on(week, '11:30', '15:00'),
      ]),
    ).toEqual([
      {
        from: 1,
        to: 7,
        periods: [
          { opens: '11:30', closes: '15:00' },
          { opens: '18:00', closes: '23:00' },
        ],
      },
    ]);
  });
});

describe('openStateAt', () => {
  const schedule = {
    timeZone: 'Europe/Budapest',
    openingHours: on([4, 5], '17:00', '01:00'),
    closures: [{ date: '2027-01-01' }],
  };
  const spans = upcomingSpans(
    schedule,
    Temporal.Instant.from('2026-12-29T10:00:00Z'),
  );

  it.each([
    ['2026-12-31T20:00:00Z', { isOpen: true }],
    ['2026-12-31T23:30:00Z', { isOpen: true }],
    ['2026-12-31T10:00:00Z', { isOpen: false, day: 'today' }],
    // Already Thursday in Budapest, but still Wednesday in UTC
    ['2026-12-30T23:30:00Z', { isOpen: false, day: 'today' }],
    ['2026-12-30T10:00:00Z', { isOpen: false, day: 'tomorrow' }],
    // Closed on New Year's Day, so the next evening is a week away
    ['2027-01-01T18:00:00Z', { isOpen: false, day: 'later' }],
  ])('at %s is %j and agrees with the contracts', (time, expected) => {
    const shared = openState(schedule, Temporal.Instant.from(time));
    const changesAt = shared.isOpen
      ? { closesAt: shared.closesAt.epochMilliseconds }
      : { opensAt: shared.opensAt!.epochMilliseconds };
    expect(openStateAt(spans, Date.parse(time), schedule.timeZone)).toEqual({
      ...expected,
      ...changesAt,
    });
  });

  it('knows nothing without opening hours', () => {
    expect(openStateAt([], 0, 'Europe/Budapest')).toBeNull();
  });
});
