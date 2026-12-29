import { useLocale, useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { codeUrl } from '@/components/site/site-links';
import { Hero } from '@/features/home/hero';
import { HomePlan, HomePlanSkeleton } from '@/features/home/home-plan';
import {
  HomeRestaurants,
  HomeRestaurantsSkeleton,
} from '@/features/home/home-restaurants';
import { SampleDemo } from '@/features/home/sample-demo';
import { RestaurantSearch } from '@/features/restaurants/restaurant-search';
import { JsonLd } from '@/features/seo/json-ld';
import { organizationData, websiteData } from '@/features/seo/structured-data';
import { pageMetadata } from '@/lib/page-metadata';

export async function generateMetadata() {
  const t = await getTranslations('Metadata');
  return pageMetadata({
    path: '/',
    title: { absolute: t('title') },
    description: t('description'),
  });
}

export default function HomePage() {
  const t = useTranslations('Home');

  return (
    <main className="flex-1">
      <JsonLd data={websiteData(useLocale())} />
      <JsonLd data={organizationData(codeUrl)} />
      <Hero
        title={t('welcome.headline')}
        lead={t('welcome.lead')}
        search={<RestaurantSearch className="grid-cols-2" />}
      >
        <Suspense fallback={<HomePlanSkeleton />}>
          <HomePlan />
        </Suspense>
      </Hero>
      <Suspense fallback={<HomeRestaurantsSkeleton />}>
        <HomeRestaurants />
      </Suspense>
      <SampleDemo
        title={t('demo.illustrationTitle')}
        lead={t('demo.illustrationLead')}
      />
    </main>
  );
}
