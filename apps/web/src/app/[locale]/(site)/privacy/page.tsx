import { useFormatter, useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { siteLinks } from '@/components/site/site-links';
import { TextPage, TextSection } from '@/components/site/text-page';
import { Link } from '@/i18n/navigation';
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
      <TextSection id="bookings" title={t('bookings.title')}>
        <p>{t('bookings.text')}</p>
        <p>{t('bookings.emails')}</p>
        <p>{t('bookings.retention')}</p>
        <p>{t('bookings.draft')}</p>
      </TextSection>
      <TextSection title={t('accounts.title')}>
        <p>{t('accounts.text')}</p>
        <p>
          {t.rich('accounts.delete', {
            link: reservationsLink,
          })}
        </p>
      </TextSection>
      <TextSection title={t('payments.title')}>
        <p>{t('payments.text')}</p>
      </TextSection>
      <TextSection title={t('phone.title')}>
        <p>{t('phone.text')}</p>
      </TextSection>
      <TextSection title={t('staff.title')}>
        <p>{t('staff.text')}</p>
      </TextSection>
      <TextSection title={t('cookies.title')}>
        <p>{t('cookies.text')}</p>
        <Terms
          terms={[
            { name: 'locale', text: t('cookies.locale') },
            { name: 'theme', text: t('cookies.theme') },
            { name: 'smartdine.session_token', text: t('cookies.session') },
            { name: 'smartdine.kiosk', text: t('cookies.kiosk') },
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
            { name: 'Stripe', text: t('services.stripe') },
            { name: 'Resend', text: t('services.resend') },
            { name: 'Google', text: t('services.google') },
          ]}
        />
      </TextSection>
      <TextSection title={t('links.title')}>
        <p>{t('links.text')}</p>
      </TextSection>
      <TextSection title={t('changes.title')}>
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
          <dt translate="no" className="font-semibold">
            {name}
          </dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  );
}

function reservationsLink(text: ReactNode) {
  return (
    <Link
      href={siteLinks.reservations}
      className="underline underline-offset-4"
    >
      {text}
    </Link>
  );
}
