import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { getPathname } from '@/i18n/navigation';

/** In place of restaurants when the API fails. The rest of the page stays usable. */
export function LoadFailed({ path }: { path: string }) {
  const t = useTranslations('Restaurants');
  const locale = useLocale();

  return (
    <Notice
      role="alert"
      tone="danger"
      action={
        <Button asChild variant="secondary">
          {/* A full reload asks the API again, also without JavaScript */}
          <a href={getPathname({ href: path, locale })}>{t('retry')}</a>
        </Button>
      }
    >
      {t('failed')}
    </Notice>
  );
}
