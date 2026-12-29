import type { Restaurant } from '@smartdine/contracts';
import { cacheLife } from 'next/cache';
import { Suspense } from 'react';
import { OpenStateText } from './open-state-text';
import { upcomingSpans } from './opening-hours';

type Schedule = Pick<Restaurant, 'timeZone' | 'openingHours' | 'closures'>;

async function getUpcomingSpans(schedule: Schedule) {
  'use cache';
  cacheLife('hours');
  return upcomingSpans(schedule, Temporal.Now.instant());
}

export async function OpenStateNow({
  restaurant: { timeZone, openingHours, closures },
}: {
  restaurant: Schedule;
}) {
  const spans = await getUpcomingSpans({ timeZone, openingHours, closures });
  return (
    <p className="min-h-6">
      <Suspense fallback={null}>
        <OpenStateText spans={spans} timeZone={timeZone} />
      </Suspense>
    </p>
  );
}
