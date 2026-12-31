import type { WaitlistEntry } from '@smartdine/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useFormatter, useTranslations } from 'next-intl';
import { contentId } from '@/components/site/skip-link';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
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
      <h2 id="waitlist" tabIndex={-1} className="type-heading outline-none">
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

/** The entry and maybe the whole list are gone, and the focus with them. */
const focusWhatIsLeft = () =>
  requestAnimationFrame(() => {
    const list = document.getElementById('waitlist');
    (list ?? document.getElementById(contentId))?.focus();
  });

function Entry({
  entry: { id, restaurant, from, until, partySize, offerToken },
}: {
  entry: WaitlistEntry;
}) {
  const t = useTranslations('MyReservations.waitlist');
  const format = useFormatter();
  const queryClient = useQueryClient();
  const { timeZone } = restaurant;
  const leave = async () => {
    await answerOf(leaveWaitlist({ client: api, path: { id } }));
    await queryClient.invalidateQueries({ queryKey: ['waitlist'] });
  };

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
      </div>
      {offerToken ? (
        <Button asChild className="self-start sm:self-center">
          <Link href={`/reservation/${offerToken}`}>{t('see')}</Link>
        </Button>
      ) : (
        <ConfirmDialog
          trigger={
            <Button
              variant="secondary"
              className="self-start sm:self-center"
              aria-label={t('leaveLabel', { name: restaurant.name })}
            >
              {t('leave')}
            </Button>
          }
          title={t('leaveTitle')}
          description={t('leaveText')}
          confirmLabel={t('leave')}
          keepLabel={t('stay')}
          failedText={t('failed')}
          onConfirm={leave}
          onDone={focusWhatIsLeft}
        />
      )}
    </li>
  );
}
