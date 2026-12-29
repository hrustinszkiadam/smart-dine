import { useFormatter, useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { TextPage, TextSection } from '@/components/site/text-page';
import { privacyUpdatedAt } from '@/lib/page-dates';
import { pageMetadata } from '@/lib/page-metadata';

export async function generateMetadata() {
  const t = await getTranslations('Privacy');
  return pageMetadata({
    path: '/privacy',
    title: t('title'),
    description: t('description'),
  });
}

export default function PrivacyPage() {
  const t = useTranslations('Privacy');
  const format = useFormatter();

  return (
    <TextPage path="/privacy" title={t('title')} lead={t('lead')}>
      <TextSection title={t('cookies.title')}>
        <p>{t('cookies.text')}</p>
        <Terms
          terms={[
            { name: 'locale', text: t('cookies.locale') },
            { name: 'theme', text: t('cookies.theme') },
          ]}
        />
      </TextSection>
      <TextSection title={t('search.title')}>
        <p>{t('search.text')}</p>
      </TextSection>
      <TextSection title={t('services.title')}>
        <Terms
          terms={[
            { name: 'Vercel', text: t('services.vercel') },
            { name: 'Neon', text: t('services.neon') },
            { name: 'Upstash', text: t('services.upstash') },
          ]}
        />
      </TextSection>
      <TextSection title={t('links.title')}>
        <p>{t('links.text')}</p>
      </TextSection>
      <TextSection title={t('changes.title')}>
        <p>{t('changes.text')}</p>
        <p className="type-small text-on-bg-muted">
          {t('changes.updated', {
            date: format.dateTime(privacyUpdatedAt, {
              dateStyle: 'long',
              timeZone: 'UTC',
            }),
          })}
        </p>
      </TextSection>
    </TextPage>
  );
}

function Terms({ terms }: { terms: { name: string; text: string }[] }) {
  return (
    <dl className="flex flex-col gap-3">
      {terms.map(({ name, text }) => (
        <div key={name}>
          <dt className="font-semibold">{name}</dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  );
}
