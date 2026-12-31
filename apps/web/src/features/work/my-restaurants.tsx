'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { SignIn } from '@/features/account/sign-in';
import { Link } from '@/i18n/navigation';
import { getCurrentUser } from '@/lib/api/session';
import { MyRestaurantsSkeleton } from './my-restaurants-skeleton';

/** What the signed-in account runs. The restaurants' own pages check again who may open them. */
export function MyRestaurants() {
  const t = useTranslations('MyRestaurants');
  const signInTexts = useTranslations('SignIn');
  const hasSignInFailed = useSearchParams().has('error');
  const me = useQuery({ queryKey: ['me'], queryFn: getCurrentUser });

  if (me.isPending) {
    return (
      <>
        <output className="sr-only">{t('loading')}</output>
        <MyRestaurantsSkeleton />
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
  if (memberships.length === 0 && !isAdmin) {
    const isSignedIn = user && !user.isAnonymous;
    return (
      <div className="mt-6 flex flex-col items-start gap-6 md:mt-8">
        {hasSignInFailed && (
          <Notice tone="danger" role="alert">
            {signInTexts('failed')}
          </Notice>
        )}
        <p className="max-w-[55ch] wrap-anywhere">
          {isSignedIn ? t('none', { email: user.email }) : t('signIn')}
        </p>
        {!isSignedIn && <SignIn providers={providers} />}
      </div>
    );
  }
  return (
    <div className="mt-6 flex flex-col gap-6 md:mt-8">
      {memberships.length > 0 && (
        <ul className="divide-y divide-line border-y border-line">
          {memberships.map(({ restaurantId, slug, name, role }) => (
            <li
              key={restaurantId}
              className="flex flex-wrap items-center gap-3 py-3"
            >
              <h2 className="flex-1 basis-full type-title sm:basis-0">
                {name}
              </h2>
              {role === 'owner' && (
                <Button asChild variant="secondary">
                  <Link
                    href={`/manage/${slug}/menu`}
                    aria-label={t('manageName', { name })}
                  >
                    {t('manage')}
                  </Link>
                </Button>
              )}
              <Button asChild variant="secondary">
                <Link
                  href={`/manage/${slug}/floor`}
                  aria-label={t('open', { name })}
                >
                  {t('floor')}
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
      {isAdmin && (
        <Button asChild variant="secondary" className="self-start">
          <Link href="/admin">{t('admin')}</Link>
        </Button>
      )}
    </div>
  );
}
