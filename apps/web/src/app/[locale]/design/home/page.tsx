import { SiteFooter } from '@/components/site/site-footer';
import { SiteHeader } from '@/components/site/site-header';
import type { PlanTable } from '@/features/floor-plan/types';
import { DemoInvitation } from '@/features/home/demo-invitation';
import { Hero } from '@/features/home/hero';
import { RestaurantShowcase } from '@/features/home/restaurant-showcase';
import { useLocale, useTranslations } from 'next-intl';
import {
  sampleBookingTimes,
  sampleFloor,
  sampleNow,
  sampleOrder,
  sampleRestaurants,
  sampleRoom,
  sampleTables,
  sampleTakenTables,
  sampleTickets,
  sampleVenue,
} from '@/samples/samples';
import { designLinks } from '../links';

function dayAfter(date: string, days: number) {
  const next = new Date(`${date}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

export default function HomeMockupPage() {
  const t = useTranslations('Home.demo');
  const locale = useLocale();
  const cities = new Map(
    sampleRestaurants.map(({ city }) => [city.en, city[locale]]),
  );
  const staffTables: PlanTable[] = sampleTables.map((table) => {
    const state = sampleFloor.find(({ label }) => label === table.label)!;
    return {
      table,
      status: state.status,
      detail: state.status === 'reserved' ? state.time : undefined,
      longDetail: state.guests
        ? t('guests', { count: state.guests })
        : undefined,
    };
  });
  const ticket = sampleTickets.find(({ id }) => id === 't2')!;

  return (
    <>
      <SiteHeader links={designLinks} />
      <main>
        <Hero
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
          restaurants={sampleRestaurants.map((restaurant) => ({
            ...restaurant,
            freeTimes: restaurant.freeTimes.filter(
              (time) => time > sampleNow.time,
            ),
          }))}
          bookingHref={designLinks.booking}
        />
        <DemoInvitation
          venueName={sampleVenue.name}
          demoHref={designLinks.demo}
          floor={{ room: sampleRoom, tables: staffTables }}
          order={{ table: '12', lines: sampleOrder }}
          ticket={{ ...ticket, language: 'hu' }}
        />
      </main>
      <SiteFooter links={designLinks} />
    </>
  );
}
