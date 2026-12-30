import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { sitePage } from '@/components/site/styles';
import { AdminScreen } from '@/features/admin/admin-screen';
import { QueryProvider } from '@/lib/api/query-provider';
import { cn } from '@/lib/cn';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Admin');
  return { title: t('title'), robots: { index: false } };
}

export default async function AdminPage() {
  const t = await getTranslations('Admin');
  const { Admin } = await getMessages();

  return (
    <main className={cn(sitePage, 'flex-1 py-6 md:py-12')}>
      <h1 className="type-display">{t('title')}</h1>
      <NextIntlClientProvider messages={{ Admin }}>
        <QueryProvider>
          <AdminScreen />
        </QueryProvider>
      </NextIntlClientProvider>
    </main>
  );
}
