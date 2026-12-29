import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { sitePage } from './styles';

export function NotFoundMessage() {
  const t = useTranslations('NotFound');

  return (
    <main
      className={cn(
        sitePage,
        'flex flex-1 flex-col items-start gap-4 py-12 lg:py-18',
      )}
    >
      <h1 className="type-display">{t('title')}</h1>
      <p className="max-w-[55ch]">{t('description')}</p>
      <div className="mt-2 flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/restaurants">{t('restaurants')}</Link>
        </Button>
        <Button asChild variant="quiet">
          <Link href="/">{t('home')}</Link>
        </Button>
      </div>
    </main>
  );
}
