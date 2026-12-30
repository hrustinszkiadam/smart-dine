import { describe, expect, it } from 'vitest';
import { sampleRoom, sampleTable, sampleTables } from '@/samples/samples';
import { alternativesTo } from './alternatives';
import { bookingDays } from './booking-days';
import { calendarHref } from './calendar';
import { tablePlace } from './table-place';
import { localDate } from './use-booking-format';
import { readChoices } from './use-choices';

describe('tablePlace', () => {
  it.each([
    ['1', 'window'],
    ['6', 'window'],
    ['15', 'bar'],
    ['8', 'middle'],
    ['11', 'kitchen'],
    ['7', 'kitchen'],
  ])('puts table %s at: %s', (label, place) => {
    expect(tablePlace(sampleTable(label), sampleRoom)).toBe(place);
  });
});

describe('calendarHref', () => {
  it('keeps the local time of the restaurant', () => {
    const file = decodeURIComponent(
      calendarHref({
        date: '2027-01-15',
        time: '19:00',
        timeZone: 'Europe/Budapest',
        title: 'Table 8, Füstös Kanál',
        location: 'Füstös köz 4, 1074 Budapest',
      }),
    );

    expect(file).toContain('DTSTART;TZID=Europe/Budapest:20270115T190000');
    expect(file).toContain('SUMMARY:Table 8\\, Füstös Kanál');
  });
});

describe('localDate', () => {
  it('moves a time after midnight to the next day', () => {
    expect(localDate('2027-01-15T23:30:00Z', 'Europe/Budapest')).toBe(
      '2027-01-16',
    );
  });
});

describe('bookingDays', () => {
  const everyDay = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
    weekday,
    opens: '12:00',
    closes: '22:00',
  }));
  const schedule = {
    timeZone: 'Europe/Budapest',
    openingHours: everyDay,
    closures: [{ date: '2027-01-17' }],
  };

  it('offers two weeks and marks closed days', () => {
    const days = bookingDays(
      schedule,
      Temporal.Instant.from('2027-01-15T10:00Z'),
    );
    expect(days).toHaveLength(14);
    expect(days.slice(0, 3)).toEqual([
      { date: '2027-01-15', isOpen: true },
      { date: '2027-01-16', isOpen: true },
      { date: '2027-01-17', isOpen: false },
    ]);
  });

  it('closes today once the last time has passed', () => {
    const [today] = bookingDays(
      schedule,
      Temporal.Instant.from('2027-01-15T19:30Z'),
    );
    expect(today).toEqual({ date: '2027-01-15', isOpen: false });
  });
});

describe('readChoices', () => {
  const venue = { tables: sampleTables };
  const days = [
    { date: '2027-01-15', isOpen: false },
    { date: '2027-01-16', isOpen: true },
    { date: '2027-01-17', isOpen: true },
  ];
  const read = (query: string) =>
    readChoices(new URLSearchParams(query), venue, days);

  it('starts with two people on the first open day', () => {
    expect(read('')).toEqual({
      partySize: 2,
      date: '2027-01-16',
      time: undefined,
      tableId: undefined,
    });
  });

  it('reads what the address says', () => {
    expect(read('party=4&date=2027-01-17&time=19:00&table=8')).toEqual({
      partySize: 4,
      date: '2027-01-17',
      time: '19:00',
      tableId: sampleTable('8').id,
    });
  });

  it.each(['party=0', 'party=2.5', 'party=999', 'party=x', 'date=2027-01-15'])(
    'ignores the impossible %s',
    (query) => {
      expect(read(query)).toMatchObject({ partySize: 2, date: '2027-01-16' });
    },
  );
});

const slotAt = (time: string, freeTableIds: string[]) => ({
  startsAt: `2027-01-15T${time}:00.000Z`,
  time,
  freeTableIds,
});

describe('alternativesTo', () => {
  const lost = sampleTable('8');
  const others = sampleTables.filter(({ id }) => id !== lost.id);

  it('offers other tables then, and the same table at the nearest times', () => {
    const slots = [
      slotAt('17:00', [lost.id]),
      slotAt(
        '19:00',
        others.map(({ id }) => id),
      ),
      slotAt('21:00', [lost.id]),
      slotAt('21:30', [lost.id]),
    ];
    const found = alternativesTo(
      { table: lost, startsAt: slots[1]!.startsAt },
      { tables: sampleTables, slots, partySize: 4 },
    );

    expect(found).toHaveLength(4);
    for (const { table, slot } of found.slice(0, 2)) {
      expect(table.id).not.toBe(lost.id);
      expect(table.seats).toBeGreaterThanOrEqual(4);
      expect(slot.time).toBe('19:00');
    }
    expect(
      found.slice(2).map(({ table, slot }) => [table.id, slot.time]),
    ).toEqual([
      [lost.id, '17:00'],
      [lost.id, '21:00'],
    ]);
  });

  it('offers nothing when everything is taken', () => {
    const slots = [slotAt('19:00', [])];
    expect(
      alternativesTo(
        { table: lost, startsAt: slots[0]!.startsAt },
        { tables: sampleTables, slots, partySize: 2 },
      ),
    ).toEqual([]);
  });
});
