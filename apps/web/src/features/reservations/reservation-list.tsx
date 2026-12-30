import type { Reservation, ReservationQuery } from '@smartdine/contracts';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Link } from '@/i18n/navigation';
import { answerOf, api } from '@/lib/api/browser';
import { listMyReservations } from '@/lib/api/generated';
import { ReservationCard } from './reservation-card';
import { ReservationsSkeleton } from './reservations-skeleton';

/** Shows nothing while the guest has no past reservations. */
export function ReservationList({ when }: Pick<ReservationQuery, 'when'>) {
  const t = useTranslations('MyReservations');
  const queryClient = useQueryClient();
  const heading = useRef<HTMLHeadingElement>(null);
  const [hasCancelled, setHasCancelled] = useState(false);
  const list = useInfiniteQuery({
    queryKey: ['reservations', when],
    queryFn: ({ pageParam, signal }) =>
      answerOf(
        listMyReservations({
          client: api,
          query: { when, cursor: pageParam },
          signal,
        }),
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: ({ nextCursor }) => nextCursor ?? undefined,
  });

  const showCancelled = async () => {
    await queryClient.invalidateQueries({ queryKey: ['reservations'] });
    setHasCancelled(true);
    // The card that had the focus has left this list
    heading.current?.focus();
  };

  if (list.isPending) {
    return when === 'upcoming' ? <ReservationsSkeleton /> : null;
  }
  const items: Reservation[] =
    list.data?.pages.flatMap((page) => page.items) ?? [];
  if (when === 'past' && items.length === 0 && !list.isError) return null;

  return (
    <section aria-labelledby={when} className="flex flex-col gap-4">
      <h2
        id={when}
        ref={heading}
        tabIndex={-1}
        className="type-heading outline-none"
      >
        {t(when)}
      </h2>
      <output className="empty:hidden">
        {hasCancelled && t('cancel.done')}
      </output>
      {items.length > 0 && (
        <ul className="flex flex-col divide-y divide-line border-y border-line">
          {items.map((reservation) => (
            <li key={reservation.id}>
              <ReservationCard
                reservation={reservation}
                onCancelled={showCancelled}
              />
            </li>
          ))}
        </ul>
      )}
      {items.length === 0 && !list.isError && (
        <div className="flex flex-col items-start gap-4">
          <p>{t('noneUpcoming')}</p>
          <Button asChild>
            <Link href="/restaurants">{t('find')}</Link>
          </Button>
        </div>
      )}
      {list.isError && (
        <Notice
          tone="danger"
          role="alert"
          action={
            <Button
              variant="secondary"
              isLoading={list.isFetching}
              onClick={() => list.refetch()}
            >
              {t('retry')}
            </Button>
          }
        >
          {t('failed')}
        </Notice>
      )}
      {list.hasNextPage && !list.isError && (
        <Button
          variant="secondary"
          className="self-start"
          isLoading={list.isFetchingNextPage}
          onClick={() => list.fetchNextPage()}
        >
          {t('more')}
        </Button>
      )}
    </section>
  );
}
