'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Link } from '@/i18n/navigation';
import { getCurrentUser } from '@/lib/api/browser';
import { Account } from './account';
import { ReservationList } from './reservation-list';
import { ReservationsSkeleton } from './reservations-skeleton';
import { SignIn } from '@/features/account/sign-in';
import { WaitlistSection } from './waitlist-section';

export function MyReservations() {
  const t = useTranslations('MyReservations');
  const hasSignInFailed = useSearchParams().has('error');
  const me = useQuery({ queryKey: ['me'], queryFn: getCurrentUser });

  if (me.isPending) {
    return (
      <>
        <output className="sr-only">{t('loading')}</output>
        <ReservationsSkeleton />
      </>
    );
  }
  if (!me.data) {
    return (
      <Notice
        tone="danger"
        role="alert"
        className="mt-8"
        action={
          <Button
            variant="secondary"
            isLoading={me.isFetching}
            onClick={() => me.refetch()}
          >
            {t('retry')}
          </Button>
        }
      >
        {t('failed')}
      </Notice>
    );
  }

  const { user, providers, memberships, isAdmin } = me.data;
  return (
    <div className="mt-6 flex flex-col gap-10 md:mt-8">
      {hasSignInFailed && (
        <Notice tone="danger" role="alert">
          {t('signIn.failed')}
        </Notice>
      )}
      {user ? (
        <>
          <WaitlistSection />
          <ReservationList when="upcoming" />
          {(memberships.length > 0 || isAdmin) && (
            <section aria-labelledby="work" className="flex flex-col gap-4">
              <h2 id="work" className="type-heading">
                {t('work.title')}
              </h2>
              {memberships.length > 0 && (
                <ul className="divide-y divide-line border-y border-line">
                  {memberships.map(({ restaurantId, slug, name, role }) => (
                    <li
                      key={restaurantId}
                      className="flex flex-wrap items-center gap-3 py-3"
                    >
                      <span className="flex-1 basis-full type-title sm:basis-0">
                        {name}
                      </span>
                      {role === 'owner' && (
                        <Button asChild variant="secondary">
                          <Link
                            href={`/manage/${slug}/menu`}
                            aria-label={t('work.manageName', { name })}
                          >
                            {t('work.manage')}
                          </Link>
                        </Button>
                      )}
                      <Button asChild variant="secondary">
                        <Link
                          href={`/manage/${slug}/floor`}
                          aria-label={t('work.open', { name })}
                        >
                          {t('work.floor')}
                        </Link>
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              {isAdmin && (
                <Button asChild variant="secondary" className="self-start">
                  <Link href="/admin">{t('work.admin')}</Link>
                </Button>
              )}
            </section>
          )}
          <ReservationList when="past" />
          <Account user={user} providers={providers} />
        </>
      ) : (
        <div className="flex flex-col items-start gap-6">
          <p className="max-w-[55ch]">{t('none')}</p>
          <Button asChild>
            <Link href="/restaurants">{t('find')}</Link>
          </Button>
          {providers.length > 0 && (
            <section
              aria-labelledby="sign-in"
              className="flex w-full flex-col gap-3 border-t border-line pt-6"
            >
              <h2 id="sign-in" className="type-title">
                {t('signIn.title')}
              </h2>
              <p className="max-w-[55ch] text-on-bg-muted">
                {t('signIn.text')}
              </p>
              <SignIn providers={providers} returnTo="/me/reservations" />
            </section>
          )}
        </div>
      )}
    </div>
  );
}
