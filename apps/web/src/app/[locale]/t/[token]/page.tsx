import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { TableLoading, TableOrder } from '@/features/table-order/table-order';
import { QueryProvider } from '@/lib/api/query-provider';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('TableOrder');
  return { title: t('pageTitle'), robots: { index: false } };
}

async function getTableMessages() {
  const {
    Allergens,
    Orders,
    Payments,
    Preferences,
    Site,
    TableOrder: texts,
  } = await getMessages();
  return {
    Allergens,
    Orders,
    Payments,
    Preferences,
    Site,
    TableOrder: texts,
  };
}

export default async function TablePage() {
  return (
    <NextIntlClientProvider messages={await getTableMessages()}>
      <QueryProvider>
        <Suspense fallback={<TableLoading />}>
          <TableOrder />
        </Suspense>
      </QueryProvider>
    </NextIntlClientProvider>
  );
}
