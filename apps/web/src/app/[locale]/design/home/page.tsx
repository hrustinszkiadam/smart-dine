import { SiteFooter } from '@/components/site/site-footer';
import { SiteHeader } from '@/components/site/site-header';
import { BookingHero } from '@/features/home/booking-hero';
import { FreeTimes } from '@/features/home/free-times';
import { RestaurantShowcase } from '@/features/home/restaurant-showcase';
import { SampleDemo } from '@/features/home/sample-demo';
import { useLocale, useTranslations } from 'next-intl';
import {
  sampleBookingTimes,
  sampleNow,
  sampleRestaurants,
  sampleRoom,
  sampleTables,
  sampleTakenTables,
  sampleVenue,
} from '@/samples/samples';
import { designLinks } from '../links';

function dayAfter(date: string, days: number) {
  const next = new Date(`${date}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

export default function HomeMockupPage() {
  const t = useTranslations('Home');
  const locale = useLocale();
  const cities = new Map(
    sampleRestaurants.map(({ city }) => [city.en, city[locale]]),
  );

  return (
    <>
      <SiteHeader links={designLinks} />
      <main>
        <BookingHero
          search={{
            cities: [...cities].map(([value, label]) => ({ value, label })),
            days: Array.from({ length: 7 }, (_, index) =>
              dayAfter(sampleNow.date, index),
            ),
            times: sampleBookingTimes
              .map(({ time }) => time)
              .filter((time) => time > sampleNow.time),
            partySizes: [1, 2, 3, 4, 5, 6, 7, 8],
            defaults: {
              city: sampleVenue.city.en,
              time: '19:00',
              guests: 4,
            },
          }}
          venue={{
            name: sampleVenue.name,
            room: sampleRoom,
            tables: sampleTables,
            takenTables: sampleTakenTables,
          }}
          resultsHref={designLinks.restaurants}
          bookingHref={designLinks.booking}
        />
        <RestaurantShowcase
          title={t('restaurants.title')}
          empty={t('restaurants.empty')}
          restaurants={sampleRestaurants.map(
            ({
              city,
              cuisine,
              summary,
              photo,
              photoAlt,
              freeTimes,
              ...rest
            }) => ({
              ...rest,
              city: city[locale],
              cuisine: cuisine[locale],
              summary: { text: summary[locale], locale },
              photo: { src: photo, alt: { text: photoAlt[locale], locale } },
              now: (
                <FreeTimes
                  slug={rest.slug}
                  name={rest.name}
                  times={freeTimes.filter((time) => time > sampleNow.time)}
                  bookingHref={designLinks.booking}
                />
              ),
            }),
          )}
        />
        <SampleDemo
          title={t('demo.title')}
          lead={t('demo.lead', { name: sampleVenue.name })}
          demoHref={designLinks.demo}
        />
      </main>
      <SiteFooter links={designLinks} />
    </>
  );
}
