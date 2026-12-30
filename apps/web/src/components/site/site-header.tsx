import { useTranslations } from 'next-intl';
import { Logo } from '@/components/ui/logo';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { PreferencesMenu } from './preferences-menu';
import { siteLink, sitePage } from './styles';

export interface SiteHeaderLinks {
  home: string;
  restaurants: string;
  reservations?: string;
  demoSection?: string;
  signIn?: string;
}

export function SiteHeader({ links }: { links: SiteHeaderLinks }) {
  const t = useTranslations('Site');
  const sections = [
    { href: links.restaurants, label: t('restaurants') },
    ...(links.reservations
      ? [{ href: links.reservations, label: t('reservations') }]
      : []),
    ...(links.demoSection
      ? [{ href: links.demoSection, label: t('demo') }]
      : []),
  ];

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
          className="-mx-2 mr-auto flex gap-2 max-sm:hidden"
        >
          {sections.map(({ href, label }) => (
            <Link key={href} href={href} className={siteLink}>
              {label}
            </Link>
          ))}
        </nav>
        {links.signIn && (
          <Link href={links.signIn} className={siteLink}>
            {t('signIn')}
          </Link>
        )}
        <PreferencesMenu className="max-sm:hidden" />
        <PreferencesMenu className="sm:hidden" sections={sections} />
      </div>
    </header>
  );
}
