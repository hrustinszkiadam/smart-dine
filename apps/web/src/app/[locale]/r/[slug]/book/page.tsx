import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import {
  BookingFrame,
  BookingFromToday,
} from '@/features/booking/booking-page';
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

export default async function BookingPage({ params }: Props) {
  const restaurant = await load(params);

  return (
    <BookingFrame>
      <BookingFromToday restaurant={restaurant} />
    </BookingFrame>
  );
}
