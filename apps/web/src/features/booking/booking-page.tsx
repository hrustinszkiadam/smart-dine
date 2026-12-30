import { cityNames, type Restaurant } from '@smartdine/contracts';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { connection } from 'next/server';
import { type ReactNode, Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { QueryProvider } from '@/lib/api/query-provider';
import { Booking } from './booking';
import { bookingDays } from './booking-days';

async function getBookingMessages() {
  const messages = await getMessages();
  return {
    Booking: messages.Booking,
    FloorPlan: messages.FloorPlan,
    Preferences: messages.Preferences,
    Site: messages.Site,
  };
}

/** Around `BookingFromToday`. */
export async function BookingFrame({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider messages={await getBookingMessages()}>
      <QueryProvider>
        <Suspense fallback={<BookingSkeleton />}>{children}</Suspense>
      </QueryProvider>
    </NextIntlClientProvider>
  );
}

export async function BookingFromToday({
  restaurant,
  isDemo = false,
}: {
  restaurant: Restaurant;
  isDemo?: boolean;
}) {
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
        isDemo,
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
