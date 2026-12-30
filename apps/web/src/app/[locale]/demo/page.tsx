import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { DemoPage } from '@/features/demo/demo-page';
import { QueryProvider } from '@/lib/api/query-provider';
import { pageMetadata } from '@/lib/page-metadata';

export async function generateMetadata() {
  const t = await getTranslations('Demo');
  return pageMetadata({
    path: '/demo',
    title: t('title'),
    description: t('description'),
  });
}

async function getDemoMessages() {
  const { Demo, Preferences, Site, TableCode } = await getMessages();
  return { Demo, Preferences, Site, TableCode };
}

export default async function Page() {
  return (
    <NextIntlClientProvider messages={await getDemoMessages()}>
      <QueryProvider>
        <DemoPage />
      </QueryProvider>
    </NextIntlClientProvider>
  );
}
