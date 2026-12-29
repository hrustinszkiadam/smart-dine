import { useTranslations } from 'next-intl';
import { Logo } from '@/components/ui/logo';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { siteLink, sitePage } from './styles';

export function SiteFooter({
  links,
}: {
  links: { privacy: string; about: string };
}) {
  const t = useTranslations('Site');

  return (
    <footer className="border-t border-line">
      <div
        className={cn(
          sitePage,
          'flex flex-col gap-4 py-8 md:flex-row md:flex-wrap md:items-center lg:flex-nowrap lg:gap-8',
        )}
      >
        <Logo withWordmark />
        <p className="max-w-[55ch] text-on-bg-muted md:order-last md:w-full lg:order-none lg:mr-auto lg:w-auto">
          {t('note')}
        </p>
        <nav
          aria-label={t('footerNavigation')}
          className="-mx-2 flex shrink-0 gap-2 md:ml-auto lg:ml-0"
        >
          <Link
            href={links.privacy}
            className={cn(siteLink, 'whitespace-nowrap')}
          >
            {t('privacy')}
          </Link>
          <Link
            href={links.about}
            className={cn(siteLink, 'whitespace-nowrap')}
          >
            {t('about')}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
