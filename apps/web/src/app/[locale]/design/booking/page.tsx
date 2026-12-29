import * as rootParams from 'next/root-params';
import type { Locale } from '@smartdine/contracts';
import { Suspense } from 'react';
import { Booking } from '@/features/booking/booking';
import {
  sampleBookingTimes,
  sampleNow,
  sampleRestaurants,
  sampleRoom,
  sampleTable,
  sampleTables,
  sampleTakenTables,
  sampleVenue,
  sampleVenueAddress,
} from '@/samples/samples';

type Query = PageProps<'/[locale]/design/booking'>['searchParams'];

const days = Array.from({ length: 7 }, (_, offset) => {
  const day = new Date(`${sampleNow.date}T12:00:00Z`);
  day.setUTCDate(day.getUTCDate() + offset);
  return day.toISOString().slice(0, 10);
});

const guest = {
  name: 'Kovács-Szentgyörgyi Bernadett',
  email: 'bernadett@example.com',
  phone: '+36 30 123 4567',
  note: '',
};

export default function BookingPage({
  searchParams,
}: PageProps<'/[locale]/design/booking'>) {
  return (
    <Suspense>
      <FromQuery searchParams={searchParams} />
    </Suspense>
  );
}

async function FromQuery({ searchParams }: { searchParams: Query }) {
  const { table, state, restaurant, time } = await searchParams;
  const locale = (await rootParams.locale()) as Locale;
  const isTableLost = state === 'taken';
  const label = typeof table === 'string' ? table : isTableLost ? '8' : '';

  const place =
    sampleRestaurants.find(({ slug }) => slug === restaurant) ?? sampleVenue;
  // Every restaurant borrows the sample room, but keeps its own free times
  const times =
    place === sampleVenue
      ? sampleBookingTimes
      : [
          ...new Set([
            ...sampleBookingTimes.map((slot) => slot.time),
            ...place.freeTimes,
          ]),
        ]
          .toSorted()
          .map((slot) => ({
            time: slot,
            isFree: place.freeTimes.includes(slot),
          }));
  const isOffered = (wanted: unknown) =>
    times.some(
      (slot) =>
        slot.isFree && slot.time === wanted && slot.time > sampleNow.time,
    );
  const initialTime =
    typeof time === 'string' && isOffered(time)
      ? time
      : times.find((slot) => slot.time >= '19:00' && slot.isFree)!.time;

  return (
    <Booking
      // A new query starts over
      key={`${place.slug}-${initialTime}-${label}-${isTableLost}`}
      venue={{
        name: place.name,
        address:
          place === sampleVenue ? sampleVenueAddress : place.city[locale],
        lang: 'hu',
        room: sampleRoom,
        tables: sampleTables,
        timeZone: sampleNow.timeZone,
      }}
      now={sampleNow}
      days={days}
      times={times}
      takenTableIds={sampleTakenTables.map((taken) => sampleTable(taken).id)}
      initial={{
        partySize: 4,
        time: initialTime,
        tableId: sampleTables.find((item) => item.label === label)?.id,
        details: isTableLost ? guest : undefined,
        isTableLost,
      }}
    />
  );
}
