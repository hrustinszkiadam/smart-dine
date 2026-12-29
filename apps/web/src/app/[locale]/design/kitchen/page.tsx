import { Suspense } from 'react';
import { KitchenDisplay } from '@/features/kitchen/kitchen-display';
import { sampleNow, sampleTickets } from '@/samples/samples';

const at = (time: string) => new Date(`${sampleNow.date}T${time}:00+01:00`);

export default function KitchenPage({
  searchParams,
}: PageProps<'/[locale]/design/kitchen'>) {
  return (
    <Suspense>
      <Kitchen searchParams={searchParams} />
    </Suspense>
  );
}

async function Kitchen({
  searchParams,
}: Pick<PageProps<'/[locale]/design/kitchen'>, 'searchParams'>) {
  const { state } = await searchParams;

  return (
    <KitchenDisplay
      tickets={
        state === 'empty'
          ? []
          : sampleTickets.toSorted((a, b) => b.ageMinutes - a.ageMinutes)
      }
      dishLocale="hu"
      now={at(sampleNow.time)}
      timeZone={sampleNow.timeZone}
      lastOrderAt={at('18:41')}
      offlineSince={state === 'offline' ? at('18:39') : undefined}
    />
  );
}
