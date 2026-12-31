import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { loadHome } from '@/features/home/home-data';
import { shareImage } from '@/features/seo/share-image';
import { routing } from '@/i18n/routing';

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function GET(
  _request: Request,
  { params }: RouteContext<'/[locale]/share-image'>,
) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: 'Home.hero' });
  const restaurant = (await loadHome())?.restaurants[0];
  return shareImage({
    title: t('headline'),
    subtitle: t('share'),
    plan: restaurant,
  });
}
