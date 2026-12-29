/** In epoch milliseconds, because not every browser has Temporal. */
export interface OpenSpan {
  opensAt: number;
  closesAt: number;
}

export type OpenStateAt =
  | { isOpen: true; closesAt: number }
  | { isOpen: false; opensAt: number; day: 'today' | 'tomorrow' | 'later' };

/** Null when nothing is known to open. Spans are in order. */
export function openStateAt(
  spans: readonly OpenSpan[],
  now: number,
  timeZone: string,
): OpenStateAt | null {
  const next = spans.find(({ closesAt }) => closesAt > now);
  if (!next) return null;
  if (next.opensAt <= now) return { isOpen: true, closesAt: next.closesAt };

  const date = new Intl.DateTimeFormat('en-CA', { timeZone });
  const days =
    (Date.parse(date.format(next.opensAt)) - Date.parse(date.format(now))) /
    86_400_000;
  return {
    isOpen: false,
    opensAt: next.opensAt,
    day: days === 0 ? 'today' : days === 1 ? 'tomorrow' : 'later',
  };
}
