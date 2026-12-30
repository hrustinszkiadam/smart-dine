import {
  type Arrival,
  type Floor,
  type FloorTable,
  reservedMinutes,
  type Visit,
} from '@smartdine/contracts';

const listedMinutes = 120;

export interface TableState {
  table: FloorTable;
  status: 'free' | 'reserved' | 'seated' | 'paying';
  visit?: Visit;
  /** The next reservation of this table. */
  arrival?: Arrival;
  /** How long its guests have been missing. */
  lateMinutes: number;
}

export function minutesSince(moment: string, now: Date) {
  const minutes = (now.getTime() - Date.parse(moment)) / 60_000;
  return Math.max(0, Math.floor(minutes));
}

const startsWithin = ({ startsAt }: Arrival, minutes: number, now: Date) =>
  Date.parse(startsAt) - now.getTime() <= minutes * 60_000;

export function tableStates(
  { tables, visits, arrivals }: Pick<Floor, 'tables' | 'visits' | 'arrivals'>,
  now: Date,
): TableState[] {
  return tables.map((table) => {
    const visit = visits.find(({ tableId }) => tableId === table.id);
    const arrival = arrivals.find(({ tableId }) => tableId === table.id);
    const common = { table, visit, arrival, lateMinutes: 0 };
    if (visit) {
      const isPaying = visit.tab.status === 'paying';
      return { ...common, status: isPaying ? 'paying' : 'seated' };
    }
    if (arrival && startsWithin(arrival, reservedMinutes, now)) {
      const lateMinutes = minutesSince(arrival.startsAt, now);
      return { ...common, status: 'reserved', lateMinutes };
    }
    return { ...common, status: 'free' };
  });
}

/** Earliest first, so late guests lead the list. */
export const expectedSoon = (arrivals: readonly Arrival[], now: Date) =>
  arrivals.filter((arrival) => startsWithin(arrival, listedMinutes, now));
