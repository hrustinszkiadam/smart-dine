'use client';

import type { FloorTable } from '@smartdine/contracts';
import { CalendarPlus, CircleCheck, MapPin } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/ui/logo';
import { calendarHref } from './calendar';
import { MiniPlan } from './mini-plan';
import { tablePlace } from './table-place';
import type { BookingVenue, GuestDetails } from './types';
import { useBookingFormat } from './use-booking-format';

interface ConfirmationProps {
  venue: BookingVenue;
  today: string;
  date: string;
  time: string;
  partySize: number;
  table: FloorTable;
  details: GuestDetails;
}

const focusOnMount = (element: HTMLElement | null) => element?.focus();

export function Confirmation({
  venue,
  today,
  date,
  time,
  partySize,
  table,
  details,
}: ConfirmationProps) {
  const t = useTranslations('Booking');
  const format = useBookingFormat(today);
  const place = t(`place.${tablePlace(table, venue.room)}`);
  const facts = [
    [t('confirmation.day'), format.longDay(date)],
    [t('confirmation.time'), format.time(time)],
    [t('confirmation.guests'), t('people', { count: partySize })],
    [t('confirmation.name'), details.name],
  ];

  return (
    <main className="mx-auto flex min-h-dvh max-w-4xl flex-col gap-8 px-4 py-6 sm:px-6 lg:justify-center">
      <p className="flex items-center gap-2 font-semibold">
        <Logo />
        <span lang={venue.lang}>{venue.name}</span>
      </p>

      <div className="grid gap-8 md:grid-cols-2 md:gap-12">
        <div className="flex flex-col gap-6">
          <div className="space-y-2">
            <CircleCheck aria-hidden className="size-8 text-ok" />
            <h1
              ref={focusOnMount}
              tabIndex={-1}
              className="type-heading outline-none"
            >
              {t('confirmation.title')}
            </h1>
            <p className="text-on-bg-muted">{t('confirmation.intro')}</p>
          </div>

          <dl className="border-t border-line tabular-nums">
            {facts.map(([term, value]) => (
              <div
                key={term}
                className="flex justify-between gap-4 border-b border-line py-3"
              >
                <dt className="text-on-bg-muted">{term}</dt>
                <dd className="text-right font-semibold wrap-anywhere">
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          <Button asChild variant="secondary" className="max-md:hidden">
            <CalendarLink {...{ venue, date, time, table }} />
          </Button>
        </div>

        <div className="flex flex-col gap-3">
          <MiniPlan
            room={venue.room}
            tables={venue.tables}
            selectedId={table.id}
            label={t('confirmation.plan', { label: table.label, place })}
          />
          <p>
            <span className="font-semibold">
              {t('table.name', { label: table.label })}
            </span>
            <span className="text-on-bg-muted"> · {place}</span>
          </p>
          <p className="flex gap-2 border-t border-line pt-3">
            <MapPin
              aria-hidden
              size={20}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0"
            />
            <span lang={venue.lang}>{venue.address}</span>
          </p>
          <Button asChild variant="secondary" className="md:hidden">
            <CalendarLink {...{ venue, date, time, table }} />
          </Button>
        </div>
      </div>
    </main>
  );
}

function CalendarLink({
  venue,
  date,
  time,
  table,
  ...props
}: Pick<ConfirmationProps, 'venue' | 'date' | 'time' | 'table'> &
  React.ComponentProps<'a'>) {
  const t = useTranslations('Booking.confirmation');

  return (
    <a
      {...props}
      download="reservation.ics"
      href={calendarHref({
        date,
        time,
        timeZone: venue.timeZone,
        title: t('event', { name: venue.name, label: table.label }),
        location: venue.address,
      })}
    >
      <CalendarPlus aria-hidden size={20} strokeWidth={1.75} />
      {t('calendar')}
    </a>
  );
}
