import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { sitePage } from '@/components/site/styles';
import { MyReservations } from '@/features/reservations/my-reservations';
import { ReservationsSkeleton } from '@/features/reservations/reservations-skeleton';
import { QueryProvider } from '@/lib/api/query-provider';
import { cn } from '@/lib/cn';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('MyReservations');
  return { title: t('title'), robots: { index: false } };
}

export default async function MyReservationsPage() {
  const t = await getTranslations('MyReservations');
  const messages = await getMessages();

  return (
    <main className={cn(sitePage, 'flex-1 py-6 md:py-12')}>
      <h1 className="type-display">{t('title')}</h1>
      <NextIntlClientProvider
        messages={{
          MyReservations: messages.MyReservations,
          Payments: messages.Payments,
          SignIn: messages.SignIn,
        }}
      >
        <QueryProvider>
          <Suspense fallback={<ReservationsSkeleton />}>
            <MyReservations />
          </Suspense>
        </QueryProvider>
      </NextIntlClientProvider>
    </main>
  );
}
