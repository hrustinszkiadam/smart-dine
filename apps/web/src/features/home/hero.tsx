'use client';

import type { FloorTable, Room } from '@smartdine/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { sitePage } from '@/components/site/styles';
import { Button } from '@/components/ui/button';
import { FloorPlan } from '@/features/floor-plan/floor-plan';
import type { PlanTable } from '@/features/floor-plan/types';
import { getPathname, Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { useClockTime } from './format';
import {
  SearchForm,
  type SearchOptions,
  type SearchValues,
} from './search-form';

export interface HeroProps {
  search: SearchOptions;
  /** The plan shows tonight in the default city. */
  venue: {
    name: string;
    room: Room;
    tables: readonly FloorTable[];
    takenTables: readonly string[];
  };
  resultsHref: string;
  bookingHref: string;
}

const isTooSmall = (table: FloorTable, guests: number) => table.seats < guests;

export function Hero({ search, venue, resultsHref, bookingHref }: HeroProps) {
  const t = useTranslations('Home.hero');
  const locale = useLocale();
  const clock = useClockTime();
  const plan = useRef<HTMLDivElement>(null);
  const isPlanOnScreen = useIsOnScreen(plan);
  const [values, setValues] = useState<SearchValues>({
    ...search.defaults,
    day: search.days[0]!,
  });
  const [selectedId, setSelectedId] = useState<string>();

  const tables: PlanTable[] = venue.tables.map((table) => ({
    table,
    status:
      isTooSmall(table, values.guests) ||
      venue.takenTables.includes(table.label)
        ? 'unavailable'
        : 'free',
  }));
  const selected = venue.tables.find(({ id }) => id === selectedId);
  const isExample =
    values.city !== search.defaults.city || values.day !== search.days[0];

  const change = (next: Partial<SearchValues>) => {
    setValues({ ...values, ...next });
    if (selected && next.guests && isTooSmall(selected, next.guests)) {
      setSelectedId(undefined);
    }
  };

  return (
    <section
      className={cn(
        sitePage,
        'grid grid-cols-1 gap-8 py-6 md:py-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-12',
      )}
    >
      <div className="flex flex-col gap-4 md:gap-6">
        <h1 className="type-display">{t('headline')}</h1>
        <p className="max-w-[48ch] text-on-bg-muted">{t('lead')}</p>
        <SearchForm
          options={search}
          values={values}
          onChange={change}
          action={getPathname({ href: resultsHref, locale })}
          isPrimary={!selected}
        />
      </div>

      <figure className="flex min-w-0 flex-col gap-3">
        <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4">
          {isExample ? (
            <span className="type-title">
              {t('example', { name: venue.name })}
            </span>
          ) : (
            <>
              <span className="type-title">{venue.name}</span>
              <span className="text-on-bg-muted tabular-nums">
                {t('planFor', {
                  time: clock(values.time),
                  guests: values.guests,
                })}
              </span>
            </>
          )}
        </figcaption>
        <div ref={plan}>
          <FloorPlan
            room={venue.room}
            tables={tables}
            selectedId={selectedId}
            onSelect={setSelectedId}
            label={t('planLabel', { name: venue.name })}
            controls={false}
          />
        </div>
        <div className="min-h-12">
          <div
            aria-live="polite"
            className={cn(
              'flex items-center justify-between gap-3',
              selected &&
                isPlanOnScreen &&
                'max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-40 max-lg:border-t max-lg:border-line max-lg:bg-surface max-lg:px-4 max-lg:pt-3 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-lg:text-ink max-lg:shadow-floating',
            )}
          >
            {selected ? (
              <>
                <p className="type-title text-balance tabular-nums">
                  {t('chosen', {
                    label: selected.label,
                    seats: selected.seats,
                  })}
                </p>
                <Button asChild className="shrink-0 px-4 sm:px-8">
                  <Link
                    href={{
                      pathname: bookingHref,
                      query: { table: selected.label },
                    }}
                  >
                    {t('reserve', { label: selected.label })}
                  </Link>
                </Button>
              </>
            ) : (
              <p className="text-on-bg-muted">{t('hint')}</p>
            )}
          </div>
        </div>
      </figure>
    </section>
  );
}

function useIsOnScreen(ref: React.RefObject<HTMLElement | null>) {
  const [isOnScreen, setIsOnScreen] = useState(false);

  useEffect(() => {
    // The bottom margin is the height of the bar, which would cover that strip
    const observer = new IntersectionObserver(
      ([entry]) => setIsOnScreen(entry!.isIntersecting),
      { rootMargin: '0px 0px -80px' },
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [ref]);

  return isOnScreen;
}
