import {
  category,
  dish,
  hungary,
  open,
  type SeedRestaurant,
} from '../build.js';
import { photos } from '@smartdine/contracts';
import { gardenRoom } from '../rooms.js';

export const setater9: SeedRestaurant = {
  ...hungary,
  ...gardenRoom,
  slug: 'setater-9',
  name: 'Sétatér 9',
  city: 'szeged',
  cuisine: 'italian',
  priceLevel: 1,
  photo: photos.pizza,
  summary: {
    en: 'Thin crust, a long terrace and a view of the river.',
    hu: 'Vékony tészta, hosszú terasz, kilátás a folyóra.',
  },
  description: {
    en: 'Pizza with a thin, crisp base, a few pastas and cold drinks, on the quiet side of the river. The dough rests for two days, so once it is gone, it is gone. Tables on the plan are indoors. You don’t need to book for the terrace.',
    hu: 'Vékony, ropogós pizzák, néhány tészta és hideg italok a folyó csendesebbik partján. A tészta két napig pihen, úgyhogy ha elfogyott, aznapra tényleg elfogyott. Az alaprajzon a benti asztalokat látod, a teraszra nem kell foglalnod.',
  },
  address: 'Fagylaltos sétány 9',
  postalCode: '6726',
  phone: '+36 62 055 101',
  latitude: 46.24768,
  longitude: 20.16254,
  depositPerGuest: null,
  openingHours: [
    ...open([1, 2, 3, 4, 7], '11:00', '22:00'),
    ...open([5, 6], '11:00', '23:00'),
  ],
  closures: [
    { date: '2027-12-24', reason: { en: 'Christmas Eve', hu: 'Szenteste' } },
    { date: '2027-12-25', reason: { en: 'Christmas Day', hu: 'Karácsony' } },
  ],
  menu: [
    category('Pizza', 'Pizzák', [
      dish(2490, { en: 'Margherita', hu: 'Margherita' }, ['gluten', 'milk'], {
        en: 'Tomato, mozzarella and basil.',
        hu: 'Paradicsom, mozzarella és bazsalikom.',
      }),
      dish(
        2990,
        { en: 'Rocket and parmesan', hu: 'Rukkolás-parmezános' },
        ['gluten', 'milk'],
        {
          en: 'With cherry tomatoes and a squeeze of lemon.',
          hu: 'Koktélparadicsommal és egy kis citrommal.',
        },
        { photo: photos.pizza },
      ),
      dish(
        3190,
        { en: 'Szeged salami and onion', hu: 'Szalámis-hagymás' },
        ['gluten', 'milk'],
        {
          en: 'Winter salami, red onion and hot paprika.',
          hu: 'Téliszalámi, lilahagyma és csípős paprika.',
        },
      ),
      dish(3290, { en: 'Four cheeses', hu: 'Négysajtos' }, ['gluten', 'milk']),
      dish(
        3390,
        { en: 'Tuna and caper', hu: 'Tonhalas-kapris' },
        ['fish', 'gluten', 'milk'],
        {
          hu: 'Tonhal, kapribogyó, olívabogyó és paradicsom.',
        },
      ),
      dish(2690, { en: 'Marinara', hu: 'Marinara' }, ['gluten'], {
        en: 'Tomato, garlic and oregano, without cheese. Vegan.',
        hu: 'Paradicsom, fokhagyma és oregánó, sajt nélkül. Vegán.',
      }),
    ]),
    category('Pasta', 'Tészták', [
      dish(
        2890,
        { en: 'Farfalle with pesto', hu: 'Farfalle pestóval' },
        ['gluten', 'milk', 'nuts'],
        {
          en: 'Basil pesto with cashews, cherry tomatoes and salad leaves.',
          hu: 'Kesudiós bazsalikompesto, koktélparadicsom és salátalevelek.',
        },
        { photo: photos.pestoPasta },
      ),
      dish(
        2790,
        { en: 'Penne all’arrabbiata', hu: 'Penne all’arrabbiata' },
        ['gluten'],
        {
          en: 'Tomato, garlic and plenty of chili.',
          hu: 'Paradicsom, fokhagyma és jó sok csili.',
        },
      ),
      dish(
        3490,
        { en: 'Lasagne', hu: 'Lasagne' },
        ['celery', 'eggs', 'gluten', 'milk'],
        null,
        { isAvailable: false },
      ),
    ]),
    category('Salads and sweets', 'Saláták és édességek', [
      dish(
        2590,
        {
          en: 'Tomato and mozzarella salad',
          hu: 'Paradicsomsaláta mozzarellával',
        },
        ['milk'],
      ),
      dish(
        1390,
        { en: 'Ice cream, two scoops', hu: 'Fagylalt, két gombóc' },
        ['eggs', 'milk'],
        {
          en: 'Ask us which flavors we have today.',
          hu: 'Kérdezd meg, milyen ízek vannak ma.',
        },
      ),
    ]),
    category('Drinks', 'Italok', [
      dish(
        1090,
        { en: 'Homemade lemonade, 0.5 l', hu: 'Házi limonádé, 0,5 l' },
        [],
      ),
      dish(990, { en: 'Draft beer, 0.5 l', hu: 'Csapolt sör, 0,5 l' }, [
        'gluten',
      ]),
      dish(
        790,
        { en: 'Wine spritzer, 0.3 l', hu: 'Nagyfröccs' },
        ['sulphites'],
        {
          en: 'Two parts white wine, one part soda water.',
          hu: 'Két deci fehérbor, egy deci szóda.',
        },
      ),
    ]),
  ],
};
