import { cityNames, type Reservation } from '@smartdine/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { answerOf, api } from '@/lib/api/browser';
import { cancelReservation } from '@/lib/api/generated';
import { ConfirmDialog } from './confirm-dialog';

export function ReservationCard({ reservation }: { reservation: Reservation }) {
  const t = useTranslations('MyReservations');
  const locale = useLocale();
  const format = useFormatter();
  const queryClient = useQueryClient();
  const { id, status, startsAt, partySize, table, restaurant } = reservation;
  const { timeZone } = restaurant;
  const start = new Date(startsAt);
  const day = format.dateTime(start, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone,
  });
  const time = format.dateTime(start, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  });
  const [shownAt] = useState(() => Date.now());
  const canCancel = status === 'confirmed' && start.getTime() > shownAt;

  return (
    <article className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center">
      <div className="relative hidden aspect-square w-24 shrink-0 overflow-hidden rounded-md bg-sunken sm:block">
        <Image
          src={restaurant.photo.src}
          alt=""
          fill
          sizes="96px"
          className="object-cover"
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="type-title">
          <Link
            href={`/r/${restaurant.slug}`}
            className="underline-offset-4 hover:underline"
          >
            {restaurant.name}
          </Link>
        </h3>
        <p className="font-semibold tabular-nums first-letter:uppercase">
          <time dateTime={startsAt}>{t('when', { day, time })}</time>
        </p>
        <p className="tabular-nums">
          {t('facts', { guests: partySize, label: table.label })}
        </p>
        <p className="text-on-bg-muted">
          {restaurant.address}, {restaurant.postalCode}{' '}
          {cityNames[restaurant.city][locale]}
        </p>
        {(status === 'cancelled' || status === 'no_show') && (
          <p className="font-semibold">{t(`status.${status}`)}</p>
        )}
      </div>
      {canCancel && (
        <ConfirmDialog
          trigger={
            <Button
              variant="secondary"
              className="self-start sm:self-center"
              aria-label={t('cancel.label', { name: restaurant.name, day })}
            >
              {t('cancel.open')}
            </Button>
          }
          title={t('cancel.title')}
          description={t('cancel.text', { name: restaurant.name, day, time })}
          confirmLabel={t('cancel.confirm')}
          keepLabel={t('cancel.keep')}
          failedText={t('cancel.failed')}
          onConfirm={() =>
            answerOf(cancelReservation({ client: api, path: { id } }))
          }
          onDone={() =>
            queryClient.invalidateQueries({ queryKey: ['reservations'] })
          }
        />
      )}
    </article>
  );
}
