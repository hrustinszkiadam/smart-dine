import { ChevronRight } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { clockTime } from '@/lib/clock-time';
import { cn } from '@/lib/cn';
import { minutesBetween } from './floor-state';
import { Localized } from './localized';
import type { Arrival, WaitingParty } from './types';

/** Who comes next: the arrivals, late ones first, then the waitlist. */
export function FloorQueue({
  arrivals,
  waitlist,
  now,
  onSelectTable,
}: {
  arrivals: readonly Arrival[];
  waitlist: readonly WaitingParty[];
  now: string;
  onSelectTable: (label: string) => void;
}) {
  const t = useTranslations('Floor');
  const format = useFormatter();
  const sorted = arrivals.toSorted(
    (a, b) =>
      (b.lateMinutes ?? 0) - (a.lateMinutes ?? 0) ||
      a.time.localeCompare(b.time),
  );

  return (
    <div className="grid content-start gap-x-8 gap-y-6 @xl:grid-cols-[3fr_2fr]">
      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h2 className="type-title">{t('arrivals')}</h2>
          <p className="type-small text-muted">{t('arrivalsHint')}</p>
        </div>
        {sorted.length === 0 && (
          <p className="py-3 text-muted">{t('noArrivals')}</p>
        )}
        <ul className="mt-1">
          {sorted.map((arrival) => {
            const { id, time, name, guests, table, lateMinutes, note } =
              arrival;
            return (
              <li key={id} className="border-b border-line last:border-b-0">
                <button
                  type="button"
                  data-arrival-table={table}
                  disabled={!table}
                  onClick={() => table && onSelectTable(table)}
                  className="-mx-2 flex w-[calc(100%+1rem)] items-start gap-3 rounded-md px-2 py-3 text-left transition-colors duration-200 enabled:hover:bg-sunken"
                >
                  <span
                    className={cn(
                      'w-12 shrink-0 font-semibold tabular-nums',
                      lateMinutes && 'text-danger',
                    )}
                  >
                    {clockTime(format, time)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold wrap-break-word">
                      {name}
                    </span>
                    <span className="block type-small text-muted tabular-nums">
                      {t('guests', { count: guests })}
                      {table && ` · ${t('tableShort', { label: table })}`}
                    </span>
                    {Boolean(lateMinutes) && (
                      <span className="block type-small font-semibold text-danger">
                        {t('late', { count: lateMinutes! })}
                      </span>
                    )}
                    {note && (
                      <Localized
                        text={note}
                        className="block type-small text-muted"
                      />
                    )}
                  </span>
                  {table && (
                    <ChevronRight
                      aria-hidden
                      size={20}
                      strokeWidth={1.75}
                      className="mt-0.5 shrink-0 text-muted"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h2 className="type-title">{t('waitlist')}</h2>
        {waitlist.length === 0 && (
          <p className="py-3 text-muted">{t('noWaitlist')}</p>
        )}
        <ul className="mt-1">
          {waitlist.map(({ id, name, guests, since }) => (
            <li
              key={id}
              className="flex items-start justify-between gap-3 border-b border-line py-3 last:border-b-0"
            >
              <span className="min-w-0">
                <span className="block font-semibold wrap-break-word">
                  {name}
                </span>
                <span className="block type-small text-muted tabular-nums">
                  {t('guests', { count: guests })}
                </span>
              </span>
              <span className="shrink-0 type-small text-muted tabular-nums">
                {t('waiting', { count: minutesBetween(since, now) })}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
