'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Logo } from '@/components/ui/logo';
import { SignIn } from '@/features/account/sign-in';
import { useAccount } from '@/features/account/use-account';
import { getPathname, Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { PreferencesMenu } from './preferences-menu';
import { siteLink, sitePage } from './styles';

export interface SiteHeaderLinks {
  home: string;
  restaurants: string;
  reservations?: string;
  work?: string;
}

export function SiteHeader({ links }: { links: SiteHeaderLinks }) {
  const t = useTranslations('Site');
  const locale = useLocale();
  const me = useAccount();
  const hasWork = me && (me.memberships.length > 0 || me.isAdmin);
  const canSignIn =
    me && (!me.user || me.user.isAnonymous) && me.providers.length > 0;

  const sections = [
    { href: links.restaurants, label: t('restaurants') },
    ...(links.reservations
      ? [{ href: links.reservations, label: t('reservations') }]
      : []),
    ...(links.work && hasWork ? [{ href: links.work, label: t('work') }] : []),
  ];
  const signIn = canSignIn && (
    <section
      aria-label={t('signIn')}
      className="flex flex-col gap-1 border-b border-line pb-4"
    >
      <span aria-hidden className="type-small font-semibold">
        {t('signIn')}
      </span>
      <SignIn
        providers={me.providers}
        failedTo={getPathname({ href: '/me/reservations', locale })}
      />
    </section>
  );

  return (
    <header className="border-b border-line">
      <div className={cn(sitePage, 'flex items-center gap-x-2 sm:gap-x-6')}>
        <Link
          href={links.home}
          className="mr-auto inline-flex min-h-16 items-center rounded-md sm:mr-4 lg:min-h-18"
        >
          <Logo withWordmark />
        </Link>
        <nav
          aria-label={t('navigation')}
          className="-mx-2 mr-auto flex gap-2 max-md:hidden"
        >
          {sections.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={cn(siteLink, 'whitespace-nowrap')}
            >
              {label}
            </Link>
          ))}
        </nav>
        <PreferencesMenu
          label={t(canSignIn ? 'account' : 'preferences')}
          className="max-md:hidden"
        >
          {signIn}
        </PreferencesMenu>
        <PreferencesMenu className="md:hidden" sections={sections}>
          {signIn}
        </PreferencesMenu>
      </div>
    </header>
  );
}
