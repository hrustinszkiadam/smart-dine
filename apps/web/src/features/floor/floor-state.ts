import type { Arrival, TableVisit } from './types';

export interface FloorState {
  visits: readonly TableVisit[];
  arrivals: readonly Arrival[];
}

export type FloorAction =
  | { type: 'seated'; guests: number }
  | {
      type:
        | 'noShow'
        | 'orderTaken'
        | 'billClosed'
        | 'cleared'
        | 'paid'
        | 'reopened';
    };

export const arrivalFor = (arrivals: readonly Arrival[], label: string) =>
  arrivals.find((arrival) => arrival.table === label);

function minutesOfDay(time: string) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours! * 60 + minutes!;
}

export function minutesBetween(from: string, to: string) {
  return minutesOfDay(to) - minutesOfDay(from);
}

/** The floor after `action` happened at the table `label` at `now` ("HH:mm"). */
export function applyAction(
  { visits, arrivals }: FloorState,
  label: string,
  action: FloorAction,
  now: string,
): FloorState {
  const takesArrival =
    action.type === 'noShow' ||
    (action.type === 'seated' &&
      visits.some((v) => v.label === label && v.status === 'reserved'));
  const remaining = takesArrival
    ? arrivals.filter(
        (arrival) => arrival.id !== arrivalFor(arrivals, label)?.id,
      )
    : arrivals;

  const next = (visit: TableVisit): TableVisit => {
    switch (action.type) {
      case 'seated':
        return { label, status: 'seated', guests: action.guests, time: now };
      case 'orderTaken':
        return { ...visit, orderTakenAt: now };
      case 'billClosed':
        return { ...visit, status: 'paying', time: now };
      case 'reopened':
        return { ...visit, status: 'seated', time: now };
      default:
        return {
          label,
          status: 'free',
          time: arrivalFor(remaining, label)?.time,
        };
    }
  };

  return {
    visits: visits.map((v) => (v.label === label ? next(v) : v)),
    arrivals: remaining,
  };
}
