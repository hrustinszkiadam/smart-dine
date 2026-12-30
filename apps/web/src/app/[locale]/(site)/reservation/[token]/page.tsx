import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { sitePage } from '@/components/site/styles';
import { Skeleton } from '@/components/ui/skeleton';
import { LinkedReservation } from '@/features/linked-reservation/linked-reservation';
import { QueryProvider } from '@/lib/api/query-provider';
import { cn } from '@/lib/cn';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('LinkedReservation');
  return {
    title: t('pageTitle'),
    robots: { index: false },
    // The address opens the reservation, so no other site may see it
    referrer: 'no-referrer',
  };
}

export default async function LinkedReservationPage() {
  const messages = await getMessages();
  return (
    <main className={cn(sitePage, 'flex-1 py-6 md:py-12')}>
      <NextIntlClientProvider
        messages={{
          LinkedReservation: messages.LinkedReservation,
          Payments: messages.Payments,
        }}
      >
        <QueryProvider>
          <Suspense fallback={<Skeleton className="h-64 w-full max-w-xl" />}>
            <LinkedReservation />
          </Suspense>
        </QueryProvider>
      </NextIntlClientProvider>
    </main>
  );
}
