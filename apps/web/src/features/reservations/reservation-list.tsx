import type { Reservation, ReservationQuery } from '@smartdine/contracts';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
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

  if (list.isPending) {
    return when === 'upcoming' ? <ReservationsSkeleton /> : null;
  }
  const items: Reservation[] =
    list.data?.pages.flatMap((page) => page.items) ?? [];
  if (when === 'past' && items.length === 0 && !list.isError) return null;

  return (
    <section aria-labelledby={when} className="flex flex-col gap-4">
      <h2 id={when} className="type-heading">
        {t(when)}
      </h2>
      {items.length > 0 && (
        <ul className="flex flex-col divide-y divide-line border-y border-line">
          {items.map((reservation) => (
            <li key={reservation.id}>
              <ReservationCard reservation={reservation} />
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
