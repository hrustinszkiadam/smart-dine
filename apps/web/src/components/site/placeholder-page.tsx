import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { SiteFooter } from './site-footer';
import { SiteHeader, type SiteHeaderLinks } from './site-header';
import { sitePage } from './styles';

export function PlaceholderPage({
  page,
  links,
}: {
  page: 'signIn' | 'privacy' | 'about';
  links: SiteHeaderLinks & { privacy: string; about: string };
}) {
  const t = useTranslations('Site');

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader links={links} />
      <main
        className={cn(sitePage, 'flex flex-1 flex-col items-start gap-4 py-12')}
      >
        <h1 className="type-heading">{t(page)}</h1>
        <p className="max-w-[55ch]">{t(`placeholder.${page}`)}</p>
        <Button asChild variant="secondary">
          <Link href={links.home}>{t('placeholder.back')}</Link>
        </Button>
      </main>
      <SiteFooter links={links} />
    </div>
  );
}
