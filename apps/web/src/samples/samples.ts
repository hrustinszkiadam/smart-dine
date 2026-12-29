// Made-up data for the mockups under /design and the picture of the screens on the home page.
// Real screens get theirs from the API.
import type {
  FloorTable,
  Locale,
  Room,
  TableShape,
  TableStatus,
} from '@smartdine/contracts';

type Localized = Record<Locale, string>;

export interface SampleMoney {
  amount: number;
  currency: 'HUF' | 'EUR';
}

const huf = (amount: number): SampleMoney => ({
  amount: amount * 100,
  currency: 'HUF',
});

export interface SampleRestaurant {
  slug: string;
  name: string;
  city: Localized;
  cuisine: Localized;
  summary: Localized;
  priceLevel: 1 | 2 | 3;
  photo: string;
  photoAlt: Localized;
  freeTimes: string[];
}

export const sampleRestaurants: SampleRestaurant[] = [
  {
    slug: 'fustos-kanal',
    name: 'Füstös Kanál',
    city: { en: 'Budapest', hu: 'Budapest' },
    cuisine: { en: 'Hungarian', hu: 'Magyar' },
    summary: {
      en: 'Slow-cooked meat, smoked paprika and a wood fire you can sit next to.',
      hu: 'Lassan sült húsok, füstölt paprika és nyílt tűz, ami mellé le is ülhetsz.',
    },
    priceLevel: 2,
    photo: '/photos/steak-with-rosemary.jpg',
    photoAlt: {
      en: 'Beef with rosemary and a fried egg on a white plate',
      hu: 'Rozmaringos marhahús tükörtojással, fehér tányéron',
    },
    freeTimes: ['19:00', '20:45', '21:15'],
  },
  {
    slug: 'nonna-berta',
    name: 'Nonna Berta',
    city: { en: 'Budapest', hu: 'Budapest' },
    cuisine: { en: 'Italian', hu: 'Olasz' },
    summary: {
      en: 'Eleven kinds of pasta, rolled every morning.',
      hu: 'Tizenegyféle tészta, minden reggel frissen nyújtva.',
    },
    priceLevel: 2,
    photo: '/photos/mushroom-pasta.jpg',
    photoAlt: {
      en: 'Wide ribbon pasta with mushrooms and spinach',
      hu: 'Széles metélt gombával és spenóttal',
    },
    freeTimes: ['19:30', '20:15', '21:00'],
  },
  {
    slug: 'kleine-gabel',
    name: 'Kleine Gabel',
    city: { en: 'Vienna', hu: 'Bécs' },
    cuisine: { en: 'Wine bar', hu: 'Borbár' },
    summary: {
      en: 'Small plates and forty Austrian wines by the glass.',
      hu: 'Kis tányérok és negyven osztrák bor, pohárral is.',
    },
    priceLevel: 3,
    photo: '/photos/dining-room-with-chandelier.jpg',
    photoAlt: {
      en: 'A red dining room under a large chandelier',
      hu: 'Vörös étterem nagy csillár alatt',
    },
    freeTimes: ['20:00', '20:30'],
  },
  {
    slug: 'setater-9',
    name: 'Sétatér 9',
    city: { en: 'Szeged', hu: 'Szeged' },
    cuisine: { en: 'Pizza', hu: 'Pizza' },
    summary: {
      en: 'Thin crust, a long terrace and a view of the river.',
      hu: 'Vékony tészta, hosszú terasz, kilátás a folyóra.',
    },
    priceLevel: 1,
    photo: '/photos/pizza-with-rocket.jpg',
    photoAlt: {
      en: 'Pizza with rocket and shaved cheese next to a lemon',
      hu: 'Rukkolás pizza sajtforgáccsal, mellette citrom',
    },
    freeTimes: ['19:15', '20:00', '20:30'],
  },
  {
    slug: 'teglagyar',
    name: 'Téglagyár Bisztró',
    city: { en: 'Szeged', hu: 'Szeged' },
    cuisine: { en: 'Bistro', hu: 'Bisztró' },
    summary: {
      en: 'Breakfast until noon, dinner at long shared tables.',
      hu: 'Délig reggeli, este vacsora hosszú, közös asztaloknál.',
    },
    priceLevel: 2,
    photo: '/photos/brick-dining-room.jpg',
    photoAlt: {
      en: 'A tall brick dining room with copper lamps',
      hu: 'Magas téglafalú étterem rézlámpákkal',
    },
    freeTimes: ['18:45', '19:45'],
  },
];

/** The restaurant that the booking, floor and kitchen mockups show. */
export const sampleVenue = sampleRestaurants[0]!;

export const sampleRoom: Room = {
  outline: [
    { x: 0, y: 0 },
    { x: 1400, y: 0 },
    { x: 1400, y: 900 },
    { x: 520, y: 900 },
    { x: 520, y: 640 },
    { x: 0, y: 640 },
  ],
  features: [
    { kind: 'window', from: { x: 120, y: 0 }, to: { x: 420, y: 0 } },
    { kind: 'window', from: { x: 540, y: 0 }, to: { x: 840, y: 0 } },
    { kind: 'window', from: { x: 960, y: 0 }, to: { x: 1260, y: 0 } },
    { kind: 'window', from: { x: 1400, y: 180 }, to: { x: 1400, y: 480 } },
    { kind: 'door', from: { x: 1180, y: 900 }, to: { x: 1300, y: 900 } },
    { kind: 'kitchen', from: { x: 0, y: 440 }, to: { x: 340, y: 640 } },
    { kind: 'bar', from: { x: 520, y: 800 }, to: { x: 900, y: 880 } },
    { kind: 'plant', from: { x: 1310, y: 20 }, to: { x: 1380, y: 90 } },
    { kind: 'plant', from: { x: 1320, y: 540 }, to: { x: 1390, y: 610 } },
    { kind: 'plant', from: { x: 20, y: 20 }, to: { x: 90, y: 90 } },
  ],
};

type TableRow = [
  label: string,
  seats: number,
  shape: TableShape,
  x: number,
  y: number,
  width: number,
  height: number,
  rotation?: number,
];

const tableRows: TableRow[] = [
  ['1', 2, 'square', 170, 150, 75, 75],
  ['2', 2, 'square', 370, 150, 75, 75],
  ['3', 4, 'round', 610, 165, 110, 110],
  ['4', 4, 'round', 850, 165, 110, 110],
  ['5', 2, 'round', 1070, 140, 80, 80],
  ['6', 4, 'rectangle', 1260, 330, 80, 140],
  ['7', 6, 'rectangle', 240, 340, 190, 85],
  ['8', 4, 'square', 560, 400, 95, 95, 45],
  ['9', 8, 'rectangle', 850, 400, 260, 95],
  ['10', 2, 'round', 1090, 320, 80, 80],
  ['11', 4, 'square', 460, 535, 90, 90],
  ['12', 6, 'round', 720, 620, 140, 140],
  ['13', 4, 'rectangle', 990, 620, 140, 80],
  ['14', 2, 'square', 1230, 620, 75, 75],
  ['15', 4, 'rectangle', 1040, 800, 140, 80],
];

export const sampleTables: FloorTable[] = tableRows.map(
  ([label, seats, shape, x, y, width, height, rotation = 0]) => ({
    id: `00000000-0000-4000-8000-${label.padStart(12, '0')}`,
    label,
    seats,
    shape,
    x,
    y,
    width,
    height,
    rotation,
  }),
);

export function sampleTable(label: string) {
  return sampleTables.find((table) => table.label === label)!;
}

/** Friday evening at the sample venue. All mockups show this moment. */
export const sampleNow = {
  date: '2027-01-15',
  time: '18:42',
  timeZone: 'Europe/Budapest',
};

/** What a guest sees when booking for four people at 19:00. */
export const sampleTakenTables = ['3', '9', '13', '15'];

export const sampleBookingTimes: { time: string; isFree: boolean }[] = [
  { time: '17:30', isFree: false },
  { time: '18:00', isFree: false },
  { time: '18:30', isFree: true },
  { time: '19:00', isFree: true },
  { time: '19:30', isFree: false },
  { time: '20:00', isFree: false },
  { time: '20:45', isFree: true },
  { time: '21:15', isFree: true },
];

export interface SampleFloorTable {
  label: string;
  status: TableStatus;
  guests?: number;
  /** Next reservation, arrival or bill request, in local time. */
  time?: string;
  guestName?: string;
  lateMinutes?: number;
}

export const sampleFloor: SampleFloorTable[] = [
  { label: '1', status: 'seated', guests: 2, time: '18:05' },
  { label: '2', status: 'free', time: '20:30' },
  { label: '3', status: 'seated', guests: 4, time: '17:50' },
  { label: '4', status: 'free' },
  { label: '5', status: 'paying', guests: 2, time: '18:37' },
  {
    label: '6',
    status: 'reserved',
    guests: 4,
    time: '19:00',
    guestName: 'Kovács-Szentgyörgyi Bernadett',
  },
  { label: '7', status: 'seated', guests: 5, time: '18:20' },
  { label: '8', status: 'free', time: '19:30' },
  {
    label: '9',
    status: 'reserved',
    guests: 8,
    time: '18:30',
    guestName: 'Oliver Brandt',
    lateMinutes: 12,
  },
  { label: '10', status: 'seated', guests: 2, time: '18:15' },
  { label: '11', status: 'free' },
  { label: '12', status: 'seated', guests: 6, time: '17:40' },
  { label: '13', status: 'paying', guests: 3, time: '18:29' },
  { label: '14', status: 'free' },
  {
    label: '15',
    status: 'reserved',
    guests: 4,
    time: '18:45',
    guestName: 'Nagy Réka',
  },
];

export interface SampleArrival {
  id: string;
  time: string;
  name: string;
  guests: number;
  table?: string;
  lateMinutes?: number;
  note?: Localized;
}

export const sampleArrivals: SampleArrival[] = [
  {
    id: 'a1',
    time: '18:30',
    name: 'Oliver Brandt',
    guests: 8,
    table: '9',
    lateMinutes: 12,
    note: { en: 'Birthday, bringing a cake', hu: 'Születésnap, hoznak tortát' },
  },
  { id: 'a2', time: '18:45', name: 'Nagy Réka', guests: 4, table: '15' },
  {
    id: 'a3',
    time: '19:00',
    name: 'Kovács-Szentgyörgyi Bernadett',
    guests: 4,
    table: '6',
    note: { en: 'High chair', hu: 'Etetőszék kell' },
  },
  { id: 'a4', time: '19:30', name: 'Lucía Ferrer', guests: 3, table: '8' },
  { id: 'a5', time: '20:30', name: 'Tóth Márk', guests: 2, table: '2' },
];

export const sampleWaitlist = [
  { id: 'w1', name: 'Emma Lindqvist', guests: 2, since: '18:31' },
  { id: 'w2', name: 'Farkas Dániel', guests: 5, since: '18:38' },
];

/** The open order of table 12, which the floor mockup opens. */
export const sampleOrder: {
  quantity: number;
  name: Localized;
  price: SampleMoney;
}[] = [
  {
    quantity: 4,
    name: {
      en: 'Smoked beef cheek, barley',
      hu: 'Füstölt marhapofa gerslivel',
    },
    price: huf(6490),
  },
  {
    quantity: 2,
    name: {
      en: 'Catfish paprikash, curd noodles',
      hu: 'Harcsapaprikás túrós csuszával',
    },
    price: huf(5890),
  },
  {
    quantity: 3,
    name: { en: 'Pickles from the cellar', hu: 'Pincei savanyúság' },
    price: huf(1290),
  },
  {
    quantity: 2,
    name: { en: 'Kadarka, 0.75 l', hu: 'Kadarka, 0,75 l' },
    price: huf(7900),
  },
];

type SampleOrder = typeof sampleOrder;

const line = (
  quantity: number,
  en: string,
  hu: string,
  price: number,
): SampleOrder[number] => ({ quantity, name: { en, hu }, price: huf(price) });

const goulash = (quantity: number) =>
  line(quantity, 'Goulash soup', 'Gulyásleves', 2490);
const dumplings = (quantity: number) =>
  line(quantity, 'Somló sponge dumplings', 'Somlói galuska', 2290);
const lemonade = (quantity: number) =>
  line(quantity, 'Elderflower lemonade', 'Bodzás limonádé', 1190);

/** The open orders of the sample floor, by table. */
export const sampleOrders: Record<string, SampleOrder> = {
  '1': [
    goulash(1),
    line(1, 'Baked goat cheese, beetroot', 'Sült kecskesajt céklával', 3290),
  ],
  '3': [
    line(1, 'Goose leg, red cabbage', 'Libacomb párolt káposztával', 6890),
    line(2, 'Wild mushroom soup', 'Erdei gombaleves', 2690),
    dumplings(4),
  ],
  '5': [goulash(2), lemonade(2)],
  '7': [
    goulash(3),
    line(2, 'Fried cheese, tartare sauce', 'Rántott sajt tartárral', 3990),
    lemonade(5),
  ],
  '10': [
    line(2, 'Tenderloin with bone marrow', 'Bélszín csontvelővel', 8990),
    line(2, 'Pickles from the cellar', 'Pincei savanyúság', 1290),
  ],
  '12': sampleOrder,
  '13': [dumplings(3), lemonade(3)],
};

export type SampleTicketState = 'queued' | 'preparing' | 'ready';

export interface SampleTicket {
  id: string;
  table: string;
  round: number;
  ageMinutes: number;
  state: SampleTicketState;
  items: {
    quantity: number;
    name: string;
    note?: string;
    isAllergy?: boolean;
  }[];
}

/** The kitchen reads the restaurant's main language, so these are Hungarian only. */
export const sampleTickets: SampleTicket[] = [
  {
    id: 't1',
    table: '12',
    round: 1,
    ageMinutes: 23,
    state: 'preparing',
    items: [
      {
        quantity: 4,
        name: 'Füstölt marhapofa gerslivel',
        note: '1 adag köret nélkül',
      },
      { quantity: 2, name: 'Harcsapaprikás túrós csuszával' },
    ],
  },
  {
    id: 't2',
    table: '3',
    round: 2,
    ageMinutes: 14,
    state: 'preparing',
    items: [
      {
        quantity: 1,
        name: 'Libacomb párolt lila káposztával és hagymás törtburgonyával',
      },
      { quantity: 1, name: 'Vajas galuska' },
      {
        quantity: 2,
        name: 'Erdei gombaleves',
        note: 'Dióallergia',
        isAllergy: true,
      },
    ],
  },
  {
    id: 't3',
    table: '7',
    round: 1,
    ageMinutes: 11,
    state: 'queued',
    items: [
      { quantity: 3, name: 'Gulyásleves' },
      { quantity: 2, name: 'Rántott sajt tartármártással' },
    ],
  },
  {
    id: 't4',
    table: '1',
    round: 1,
    ageMinutes: 8,
    state: 'ready',
    items: [
      { quantity: 1, name: 'Gulyásleves' },
      { quantity: 1, name: 'Sült kecskesajt céklával' },
    ],
  },
  {
    id: 't5',
    table: '10',
    round: 1,
    ageMinutes: 6,
    state: 'queued',
    items: [
      {
        quantity: 2,
        name: 'Bélszín csontvelővel',
        note: 'Az egyik véresen, a másik jól átsütve',
      },
      { quantity: 2, name: 'Pincei savanyúság' },
    ],
  },
  {
    id: 't6',
    table: '3',
    round: 3,
    ageMinutes: 2,
    state: 'queued',
    items: [{ quantity: 4, name: 'Somlói galuska' }],
  },
  {
    id: 't7',
    table: '7',
    round: 2,
    ageMinutes: 1,
    state: 'queued',
    items: [
      {
        quantity: 1,
        name: 'Gyerekadag rántott csirkemell',
        note: 'Gluténmentes panírral',
        isAllergy: true,
      },
      { quantity: 1, name: 'Hasábburgonya' },
    ],
  },
];

export const sampleVenueAddress = 'Füstös köz 4, 1074 Budapest';
