import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { codeUrl } from '@/components/site/site-links';
import { textLink } from '@/components/site/styles';
import { TextPage, TextSection } from '@/components/site/text-page';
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

export default function AboutPage() {
  const t = useTranslations('About');

  return (
    <TextPage path="/about" title={t('title')} lead={t('lead')}>
      <TextSection title={t('madeUp.title')}>
        <p>{t('madeUp.text')}</p>
      </TextSection>
      <TextSection title={t('today.title')}>
        <p>{t('today.text')}</p>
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
    </TextPage>
  );
}
