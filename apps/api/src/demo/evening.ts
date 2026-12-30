import {
  type Locale,
  stayMinutes,
  type TicketItemStatus,
} from '@smartdine/contracts';
import { schema, type Transaction } from '@smartdine/db';
import { eq } from 'drizzle-orm';
import { hashTableToken } from '../auth/table-token.js';
import { hashPin } from '../kiosk/pin.js';

// What is going on in a demo restaurant when a visitor opens it.

const {
  employees,
  menuItems,
  reservations,
  tables,
  tableSessions,
  tabs,
  ticketItems,
  tickets,
} = schema;

export const demoEmployees = [
  { name: 'Anna', pin: '1234' },
  { name: 'Bence', pin: '2580' },
  { name: 'Dóra', pin: '4321' },
];

/** Where the visitor sits. Nothing has been ordered there yet. */
export const demoTable = '4';

interface Round {
  minutesAgo: number;
  status: TicketItemStatus;
  /** English names from the menu, with how many. */
  items: [dish: string, quantity: number, note?: Record<Locale, string>][];
}

interface Visit {
  table: string;
  guests: number;
  name?: string;
  minutesAgo: number;
  payingForMinutes?: number;
  rounds: Round[];
}

const visits: Visit[] = [
  {
    table: '1',
    guests: 2,
    name: 'Fekete Márton',
    minutesAgo: 35,
    rounds: [
      {
        minutesAgo: 28,
        status: 'served',
        items: [
          ['Goulash soup', 2],
          ['Kadarka, 0.1 l', 2],
        ],
      },
      {
        minutesAgo: 6,
        status: 'preparing',
        items: [
          ['Goose leg, red cabbage', 1],
          [
            'Rump steak, soft egg and tomatoes',
            1,
            { en: 'Well done', hu: 'Jól átsütve' },
          ],
        ],
      },
    ],
  },
  {
    table: '7',
    guests: 5,
    name: 'Szalai Júlia',
    minutesAgo: 20,
    rounds: [
      {
        minutesAgo: 12,
        status: 'ready',
        items: [
          ['Wild mushroom soup', 3],
          ['Baked goat cheese, beetroot', 2],
          ['Elderflower lemonade', 5],
        ],
      },
    ],
  },
  {
    table: '12',
    guests: 4,
    minutesAgo: 9,
    rounds: [
      {
        minutesAgo: 2,
        status: 'queued',
        items: [
          ['Smoked beef cheek, barley', 2],
          ['Fried cheese, tartare sauce', 1],
          ['Pickles from the cellar', 2],
        ],
      },
    ],
  },
  {
    table: '5',
    guests: 2,
    name: 'Orsós Gergő',
    minutesAgo: 80,
    payingForMinutes: 3,
    rounds: [
      {
        minutesAgo: 70,
        status: 'served',
        items: [
          ['Catfish paprikash, curd noodles', 2],
          ['Somló sponge dumplings', 1],
          ['Elderflower lemonade', 2],
        ],
      },
    ],
  },
];

const bookings: {
  table: string;
  guests: number;
  name: string;
  /** Half hours after the next full or half hour. */
  slot: number;
  note?: Record<Locale, string>;
}[] = [
  { table: '2', guests: 2, name: 'Barta Nóra', slot: 0 },
  { table: '8', guests: 4, name: 'Vámos Dániel', slot: 2 },
  {
    table: '9',
    guests: 7,
    name: 'Kerekes Ilona',
    slot: 3,
    note: {
      en: 'It is a birthday, we bring a cake.',
      hu: 'Szülinapot ünneplünk, tortát is hozunk.',
    },
  },
  { table: '14', guests: 2, name: 'Pintér Áron', slot: 5 },
];

const minute = 60_000;
const halfHour = 30 * minute;

const stayFrom = (startsAt: Date) => ({
  startsAt,
  endsAt: new Date(startsAt.getTime() + stayMinutes * minute),
});

/** Returns the employee who is using the kiosks. */
export async function insertEvening(
  tx: Transaction,
  {
    restaurantId,
    locale,
    secret,
    tableToken,
  }: {
    restaurantId: string;
    locale: Locale;
    secret: string;
    tableToken: string;
  },
): Promise<string> {
  const now = Date.now();
  const ago = (minutes: number) => new Date(now - minutes * minute);
  const tableIds = new Map(
    (
      await tx
        .select({ label: tables.label, id: tables.id })
        .from(tables)
        .where(eq(tables.restaurantId, restaurantId))
    ).map(({ label, id }) => [label, id]),
  );
  const dishes = new Map(
    (
      await tx
        .select()
        .from(menuItems)
        .where(eq(menuItems.restaurantId, restaurantId))
    ).map((dish) => [dish.name.en, dish]),
  );
  const seat = async ({ minutesAgo, payingForMinutes, ...visit }: Visit) => {
    const tableId = tableIds.get(visit.table)!;
    const openedAt = ago(minutesAgo);
    const [reservation] = await tx
      .insert(reservations)
      .values({
        restaurantId,
        tableId,
        status: 'seated',
        ...stayFrom(openedAt),
        partySize: visit.guests,
        locale,
        guestName: visit.name,
      })
      .returning({ id: reservations.id });
    const [tab] = await tx
      .insert(tabs)
      .values({
        restaurantId,
        tableId,
        reservationId: reservation!.id,
        currency: 'HUF',
        openedAt,
        ...(payingForMinutes && {
          status: 'paying',
          payingSince: ago(payingForMinutes),
        }),
      })
      .returning({ id: tabs.id });
    const tabId = tab!.id;
    for (const [index, round] of visit.rounds.entries()) {
      const [ticket] = await tx
        .insert(tickets)
        .values({
          restaurantId,
          tabId,
          number: index + 1,
          source: 'staff',
          createdAt: ago(round.minutesAgo),
        })
        .returning({ id: tickets.id });
      await tx.insert(ticketItems).values(
        round.items.map(([dish, quantity, note], position) => {
          const { id: menuItemId, name, price } = dishes.get(dish)!;
          return {
            restaurantId,
            ticketId: ticket!.id,
            menuItemId,
            position,
            name,
            price,
            quantity,
            note: note?.[locale],
            status: round.status,
          };
        }),
      );
    }
    return tabId;
  };

  for (const visit of visits) await seat(visit);
  const tabId = await seat({
    table: demoTable,
    guests: 2,
    name: { en: 'You', hu: 'Te' }[locale],
    minutesAgo: 1,
    rounds: [],
  });
  await tx
    .insert(tableSessions)
    .values({ restaurantId, tabId, tokenHash: hashTableToken(tableToken) });

  const nextSlot = Math.ceil(now / halfHour) * halfHour;
  await tx.insert(reservations).values(
    bookings.map(({ table, guests, name, slot, note }) => ({
      restaurantId,
      tableId: tableIds.get(table)!,
      status: 'confirmed' as const,
      ...stayFrom(new Date(nextSlot + slot * halfHour)),
      partySize: guests,
      locale,
      confirmedAt: ago(60),
      guestName: name,
      note: note?.[locale],
    })),
  );

  const added = await tx
    .insert(employees)
    .values(
      demoEmployees.map(({ name, pin }) => ({
        restaurantId,
        name,
        pinHash: hashPin(secret, restaurantId, pin),
      })),
    )
    .returning({ id: employees.id });
  return added[0]!.id;
}
