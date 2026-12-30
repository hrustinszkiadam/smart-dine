import type { Arrival, FloorTable } from '@smartdine/contracts';
import { ChevronRight } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';
import { localTime } from '@/lib/local-time';
import { expectedSoon, minutesSince } from './floor-state';

interface ArrivalListProps {
  arrivals: readonly Arrival[];
  tables: readonly FloorTable[];
  now: Date;
  timeZone: string;
  onSelectTable: (id: string) => void;
}

export function ArrivalList({
  arrivals,
  tables,
  now,
  timeZone,
  onSelectTable,
}: ArrivalListProps) {
  const t = useTranslations('Floor');
  const format = useFormatter();
  const expected = expectedSoon(arrivals, now);

  return (
    <section>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="type-title">{t('arrivals')}</h2>
        <p className="type-small text-muted">{t('arrivalsHint')}</p>
      </div>
      {expected.length === 0 && (
        <p className="py-3 text-muted">{t('noArrivals')}</p>
      )}
      <ul className="mt-1">
        {expected.map((arrival) => {
          const { reservationId, startsAt, name, guests, tableId, note } =
            arrival;
          const late = minutesSince(startsAt, now);
          const label = tables.find(({ id }) => id === tableId)!.label;
          return (
            <li
              key={reservationId}
              className="border-b border-line last:border-b-0"
            >
              <button
                type="button"
                data-arrival-table={tableId}
                onClick={() => onSelectTable(tableId)}
                className="-mx-2 flex w-[calc(100%+1rem)] items-start gap-3 rounded-md px-2 py-3 text-left transition-colors duration-200 hover:bg-sunken"
              >
                <span
                  className={cn(
                    'w-12 shrink-0 font-semibold tabular-nums',
                    late > 0 && 'text-danger',
                  )}
                >
                  {localTime(format, startsAt, timeZone)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold wrap-break-word">
                    {name ?? t('unnamed')}
                  </span>
                  <span className="block type-small text-muted tabular-nums">
                    {t('guests', { count: guests })} ·{' '}
                    {t('tableShort', { label })}
                  </span>
                  {late > 0 && (
                    <span className="block type-small font-semibold text-danger">
                      {t('late', { count: late })}
                    </span>
                  )}
                  {note && (
                    <span className="block type-small wrap-break-word text-muted">
                      {note}
                    </span>
                  )}
                </span>
                <ChevronRight
                  aria-hidden
                  size={20}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-muted"
                />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
