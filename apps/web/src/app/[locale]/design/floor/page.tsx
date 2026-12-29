import { Suspense } from 'react';
import { FloorScreen } from '@/features/floor/floor-screen';
import {
  sampleArrivals,
  sampleFloor,
  sampleNow,
  sampleOrders,
  sampleRoom,
  sampleTables,
  sampleVenue,
  sampleWaitlist,
} from '@/samples/samples';

type Props = PageProps<'/[locale]/design/floor'>;

export default function FloorPage({ searchParams }: Props) {
  return (
    <Suspense>
      <SampleFloor searchParams={searchParams} />
    </Suspense>
  );
}

async function SampleFloor({ searchParams }: Pick<Props, 'searchParams'>) {
  const { table, state } = await searchParams;

  return (
    <FloorScreen
      restaurant={{ name: sampleVenue.name, lang: 'hu' }}
      now={sampleNow.time}
      room={sampleRoom}
      tables={sampleTables}
      visits={sampleFloor}
      arrivals={sampleArrivals}
      waitlist={sampleWaitlist}
      orders={sampleOrders}
      initialTable={typeof table === 'string' ? table : undefined}
      offlineSince={state === 'offline' ? '18:41' : undefined}
    />
  );
}
