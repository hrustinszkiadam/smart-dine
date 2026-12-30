import { useLocale, useTranslations } from 'next-intl';
import { textLink } from '@/components/site/styles';
import { QrCode } from '@/components/ui/qr-code';
import { getPathname } from '@/i18n/navigation';

/** The way from a table to its page: a code for phones, and a link for this device. */
export function TableLink({ token }: { token: string }) {
  const t = useTranslations('TableCode');
  const path = getPathname({ href: `/t/${token}`, locale: useLocale() });

  return (
    <div className="flex flex-col items-center gap-2">
      <QrCode
        value={new URL(path, window.location.origin).href}
        label={t('label')}
      />
      <a href={path} target="_blank" className={textLink}>
        {t('open')}
      </a>
    </div>
  );
}
