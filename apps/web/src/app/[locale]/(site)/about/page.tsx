import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { codeUrl, siteLinks } from '@/components/site/site-links';
import { textLink } from '@/components/site/styles';
import { TextPage, TextSection } from '@/components/site/text-page';
import { Link } from '@/i18n/navigation';
import { pageMetadata } from '@/lib/page-metadata';

export async function generateMetadata() {
  const t = await getTranslations('About');
  return pageMetadata({
    path: '/about',
    title: { absolute: t('title') },
    description: t('description'),
  });
}

const b = (chunks: ReactNode) => <b className="font-semibold">{chunks}</b>;

const hardParts = [
  {
    part: 'tables',
    code: 'apps/api/src/bookings/bookings.service.ts',
    test: 'apps/api/test/bookings.test.ts',
  },
  {
    part: 'orders',
    code: 'apps/api/src/outbox/outbox.service.ts',
    test: 'apps/api/test/realtime.test.ts',
  },
  {
    part: 'privacy',
    code: 'packages/db/src/tenant.ts',
    test: 'apps/api/test/isolation.test.ts',
  },
] as const;

export default function AboutPage() {
  const t = useTranslations('About');

  return (
    <TextPage path="/about" title={t('title')} lead={t('lead')}>
      <TextSection title={t('madeUp.title')}>
        <p>{t('madeUp.text')}</p>
      </TextSection>
      <TextSection title={t('today.title')}>
        <p>{t('today.text')}</p>
        <Link href={siteLinks.demo} className={textLink}>
          {t('demo')}
        </Link>
      </TextSection>
      <TextSection title={t('built.title')}>
        <p>{t.rich('built.web', { b })}</p>
        <p>{t.rich('built.api', { b })}</p>
        <p>{t.rich('built.data', { b })}</p>
        <p>{t.rich('built.plan', { b })}</p>
        <a href={codeUrl} className={textLink}>
          {t('code')}
        </a>
      </TextSection>
      <TextSection title={t('hard.title')}>
        {hardParts.map(({ part, code, test }) => (
          <div key={part}>
            <p>{t.rich(`hard.${part}`, { b })}</p>
            <p className="flex flex-wrap gap-x-6">
              <a href={`${codeUrl}/blob/main/${code}`} className={textLink}>
                {t(`hard.code.${part}`)}
              </a>
              <a href={`${codeUrl}/blob/main/${test}`} className={textLink}>
                {t(`hard.test.${part}`)}
              </a>
            </p>
          </div>
        ))}
      </TextSection>
      <TextSection title={t('history.title')}>
        <p>{t('history.text')}</p>
      </TextSection>
    </TextPage>
  );
}
