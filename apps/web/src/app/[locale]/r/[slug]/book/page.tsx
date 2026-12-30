import { cityNames, type Restaurant } from '@smartdine/contracts';
import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Booking } from '@/features/booking/booking';
import { bookingDays } from '@/features/booking/booking-days';
import { QueryProvider } from '@/lib/api/query-provider';
import { getRestaurant } from '@/lib/api/restaurants';
import { unknownParam } from '@/lib/unknown-param';

// Nothing can be shown before the restaurant is known
export const instant = false;

type Props = PageProps<'/[locale]/r/[slug]/book'>;

export function generateStaticParams() {
  return [{ slug: unknownParam }];
}

async function load(params: Props['params']) {
  const { slug } = await params;
  const restaurant = slug === unknownParam ? null : await getRestaurant(slug);
  return restaurant ?? notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await load(params);
  const t = await getTranslations('Booking');
  return { title: t('pageTitle', { name }), robots: { index: false } };
}

async function getBookingMessages() {
  const messages = await getMessages();
  return {
    Booking: messages.Booking,
    FloorPlan: messages.FloorPlan,
    Preferences: messages.Preferences,
    Site: messages.Site,
  };
}

export default async function BookingPage({ params }: Props) {
  const restaurant = await load(params);

  return (
    <NextIntlClientProvider messages={await getBookingMessages()}>
      <QueryProvider>
        <Suspense fallback={<BookingSkeleton />}>
          <BookingFromToday restaurant={restaurant} />
        </Suspense>
      </QueryProvider>
    </NextIntlClientProvider>
  );
}

async function BookingFromToday({ restaurant }: { restaurant: Restaurant }) {
  await connection();
  const locale = await getLocale();
  const { id, slug, name, address, postalCode, city } = restaurant;
  const days = bookingDays(restaurant, Temporal.Now.instant());

  return (
    <Booking
      venue={{
        id,
        slug,
        name,
        address: `${address}, ${postalCode} ${cityNames[city][locale]}`,
        lang: restaurant.defaultLocale,
        room: restaurant.room,
        tables: restaurant.tables,
        timeZone: restaurant.timeZone,
      }}
      today={days[0]!.date}
      days={days}
    />
  );
}

function BookingSkeleton() {
  return (
    <main className="flex h-dvh flex-col gap-4 p-4 lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:p-6">
      <Skeleton className="h-1/2 w-full rounded-lg lg:h-full" />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </main>
  );
}
