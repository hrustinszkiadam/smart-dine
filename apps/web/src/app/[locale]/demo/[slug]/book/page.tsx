import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import {
  BookingFrame,
  BookingFromToday,
} from '@/features/booking/booking-page';
import { getOwnRestaurant } from '@/lib/api/restaurants';

type Props = PageProps<'/[locale]/demo/[slug]/book'>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Demo');
  return { title: t('guest.book'), robots: { index: false } };
}

export default function DemoBookingPage({ params }: Props) {
  return (
    <BookingFrame>
      <OwnBooking params={params} />
    </BookingFrame>
  );
}

async function OwnBooking({ params }: Pick<Props, 'params'>) {
  const { slug } = await params;
  const restaurant = await getOwnRestaurant(slug);
  if (!restaurant) notFound();
  return <BookingFromToday isDemo restaurant={restaurant} />;
}
