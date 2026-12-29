import { cityNames } from '@smartdine/contracts';
import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { shareImage } from '@/features/seo/share-image';
import { routing } from '@/i18n/routing';
import { getRestaurant } from '@/lib/api/restaurants';
import { unknownParam } from '@/lib/unknown-param';

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale, slug: unknownParam }));
}

export async function GET(
  _request: Request,
  { params }: RouteContext<'/[locale]/r/[slug]/share-image'>,
) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) return missing();
  const restaurant = slug === unknownParam ? null : await getRestaurant(slug);
  if (!restaurant) return missing();

  const { name, city, cuisine, room, tables } = restaurant;
  const t = await getTranslations({ locale, namespace: 'Places.cuisine' });
  return shareImage({
    title: name,
    subtitle: `${cityNames[city][locale]}, ${t(`${cuisine}.kind`)}`,
    plan: { room, tables },
  });
}

const missing = () => new Response(null, { status: 404 });
