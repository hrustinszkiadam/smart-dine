import type { Arrival, FloorTable, Visit } from '@smartdine/contracts';
import { describe, expect, it } from 'vitest';
import { expectedSoon, tableStates } from './floor-state';

const now = new Date('2027-03-05T18:00:00Z');
const table = { id: 't1', label: '1', seats: 4 } as FloorTable;

const arrivalAt = (time: string): Arrival => ({
  reservationId: time,
  tableId: 't1',
  startsAt: `2027-03-05T${time}:00.000Z`,
  guests: 2,
  name: 'Nagy Réka',
  note: '',
});

const visit = (status: 'open' | 'paying') =>
  ({ tableId: 't1', guests: 3, guestName: null, tab: { status } }) as Visit;

const stateWith = (visits: Visit[], arrivals: Arrival[]) =>
  tableStates({ tables: [table], visits, arrivals }, now)[0]!;

describe('tableStates', () => {
  it('reserves a table from half an hour before its guests arrive', () => {
    expect(stateWith([], [arrivalAt('18:31')]).status).toBe('free');
    expect(stateWith([], [arrivalAt('18:30')])).toMatchObject({
      status: 'reserved',
      lateMinutes: 0,
    });
  });

  it('counts how late the guests are', () => {
    expect(stateWith([], [arrivalAt('17:48')]).lateMinutes).toBe(12);
  });

  it('shows the guests at a table before those who are still to come', () => {
    const arrivals = [arrivalAt('18:10')];
    expect(stateWith([visit('open')], arrivals)).toMatchObject({
      status: 'seated',
      arrival: arrivals[0],
      lateMinutes: 0,
    });
    expect(stateWith([visit('paying')], arrivals).status).toBe('paying');
  });
});

describe('expectedSoon', () => {
  it('lists the next two hours and everyone who is late', () => {
    const times = ['17:30', '20:00', '20:01'];
    expect(
      expectedSoon(times.map(arrivalAt), now).map((item) => item.reservationId),
    ).toEqual(['17:30', '20:00']);
  });
});
