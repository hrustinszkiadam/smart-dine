import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { sitePage } from '@/components/site/styles';
import { MyRestaurants } from '@/features/work/my-restaurants';
import { MyRestaurantsSkeleton } from '@/features/work/my-restaurants-skeleton';
import { QueryProvider } from '@/lib/api/query-provider';
import { cn } from '@/lib/cn';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('MyRestaurants');
  return { title: t('title'), robots: { index: false } };
}

export default async function MyRestaurantsPage() {
  const t = await getTranslations('MyRestaurants');
  const { MyRestaurants: texts, SignIn } = await getMessages();

  return (
    <main className={cn(sitePage, 'flex-1 py-6 md:py-12')}>
      <h1 className="type-display">{t('title')}</h1>
      <NextIntlClientProvider messages={{ MyRestaurants: texts, SignIn }}>
        <QueryProvider>
          <Suspense fallback={<MyRestaurantsSkeleton />}>
            <MyRestaurants />
          </Suspense>
        </QueryProvider>
      </NextIntlClientProvider>
    </main>
  );
}
