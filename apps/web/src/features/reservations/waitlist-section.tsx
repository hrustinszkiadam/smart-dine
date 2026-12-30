import type { WaitlistEntry } from '@smartdine/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Link } from '@/i18n/navigation';
import { answerOf, api } from '@/lib/api/browser';
import { leaveWaitlist, listMyWaitlist } from '@/lib/api/generated';
import { localTime } from '@/lib/local-time';

/** Shows nothing while the guest waits nowhere. */
export function WaitlistSection() {
  const t = useTranslations('MyReservations');
  const waitlist = useQuery({
    queryKey: ['waitlist'],
    queryFn: ({ signal }) => answerOf(listMyWaitlist({ client: api, signal })),
  });

  if (waitlist.isError && !waitlist.data) {
    return (
      <Notice tone="danger" role="alert">
        {t('waitlist.failed')}
      </Notice>
    );
  }
  if (!waitlist.data?.items.length) return null;
  return (
    <section aria-labelledby="waitlist" className="flex flex-col gap-4">
      <h2 id="waitlist" className="type-heading">
        {t('waitlist.title')}
      </h2>
      <ul className="flex flex-col divide-y divide-line border-y border-line">
        {waitlist.data.items.map((entry) => (
          <Entry key={entry.id} entry={entry} />
        ))}
      </ul>
    </section>
  );
}

function Entry({
  entry: { id, restaurant, from, until, partySize, offerToken },
}: {
  entry: WaitlistEntry;
}) {
  const t = useTranslations('MyReservations.waitlist');
  const format = useFormatter();
  const queryClient = useQueryClient();
  const { timeZone } = restaurant;
  const leaving = useMutation({
    networkMode: 'always',
    mutationFn: () => answerOf(leaveWaitlist({ client: api, path: { id } })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['waitlist'] }),
  });

  return (
    <li className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center">
      <div className="flex-1">
        <h3 className="type-title">{restaurant.name}</h3>
        <p className="font-semibold tabular-nums first-letter:uppercase">
          {t('when', {
            day: format.dateTime(new Date(from), {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              timeZone,
            }),
            from: localTime(format, from, timeZone),
            until: localTime(format, until, timeZone),
          })}
        </p>
        <p>{t('guests', { count: partySize })}</p>
        <p className="text-on-bg-muted">
          {t(offerToken ? 'offered' : 'waiting')}
        </p>
        {leaving.isError && <p role="alert">{t('failed')}</p>}
      </div>
      {offerToken ? (
        <Button asChild className="self-start sm:self-center">
          <Link href={`/reservation/${offerToken}`}>{t('see')}</Link>
        </Button>
      ) : (
        <Button
          variant="secondary"
          className="self-start sm:self-center"
          aria-label={t('leaveLabel', { name: restaurant.name })}
          isLoading={leaving.isPending}
          onClick={() => leaving.mutate()}
        >
          {t('leave')}
        </Button>
      )}
    </li>
  );
}
