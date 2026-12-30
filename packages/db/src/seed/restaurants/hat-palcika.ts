import {
  category,
  dish,
  hungary,
  open,
  type SeedRestaurant,
} from '../build.js';
import { photos } from '@smartdine/contracts';
import { longHall } from '../rooms.js';

export const hatPalcika: SeedRestaurant = {
  ...hungary,
  ...longHall,
  slug: 'hat-palcika',
  name: 'Hat Pálcika',
  city: 'budapest',
  cuisine: 'asian',
  priceLevel: 1,
  photo: photos.dumplings,
  summary: {
    en: 'Hand-folded dumplings, noodle soups and big tables for sharing.',
    hu: 'Kézzel hajtogatott gombócok, tésztalevesek és nagy asztalok, ahol mindenki csipeget mindenből.',
  },
  description: {
    en: 'The name means six chopsticks: enough for three people and one bamboo basket. Dumplings are folded at the end of the long counter and steamed to order, so they take about ten minutes. Everything arrives as soon as it is ready, in no particular order.',
    hu: 'Hat pálcika pont három embernek elég, egy bambuszkosár mellé. A gombócokat a hosszú pult végében hajtogatjuk és rendelésre gőzöljük, úgyhogy kell nekik nagyjából tíz perc. Minden akkor érkezik az asztalodra, amikor elkészült, ne várj előételt és főételt külön.',
  },
  address: 'Bambuszgőz utca 6',
  postalCode: '1119',
  phone: '+36 1 055 0103',
  latitude: 47.46504,
  longitude: 19.03291,
  depositPerGuest: null,
  openingHours: open([1, 2, 3, 4, 5, 6, 7], '11:30', '22:00'),
  closures: [
    {
      date: '2027-02-08',
      reason: { en: 'Staff holiday', hu: 'Szabadságon vagyunk' },
    },
  ],
  menu: [
    category('Dumplings, six pieces', 'Gombócok, hat darab', [
      dish(
        2690,
        {
          en: 'Pork and chive dumplings',
          hu: 'Sertéshúsos gombóc snidlinggel',
        },
        ['gluten', 'sesame', 'soy'],
        {
          en: 'Steamed, with black sesame and a soy and vinegar dip.',
          hu: 'Gőzölve, fekete szezámmal és ecetes szójaszósszal.',
        },
        { photo: photos.dumplings },
      ),
      dish(
        2990,
        { en: 'Prawn dumplings', hu: 'Garnélás gombóc' },
        ['crustaceans', 'sesame'],
        {
          en: 'In a thin, translucent rice and tapioca wrapper.',
          hu: 'Vékony, áttetsző rizs- és tápiókatésztában.',
        },
      ),
      dish(
        2490,
        { en: 'Mushroom and cabbage dumplings', hu: 'Gombás-káposztás gombóc' },
        ['gluten', 'sesame', 'soy'],
        {
          en: 'Fried on one side. Vegan.',
          hu: 'Az egyik oldalán megpirítva. Vegán.',
        },
      ),
      dish(
        2790,
        {
          en: 'Chicken wontons in chili oil',
          hu: 'Csirkés wonton csiliolajban',
        },
        ['eggs', 'gluten', 'peanuts', 'sesame', 'soy'],
        {
          en: 'Quite hot, with crushed peanuts.',
          hu: 'Rendesen csíp, tört mogyoróval.',
        },
      ),
    ]),
    category('Noodles and rice', 'Tészták és rizs', [
      dish(
        3690,
        { en: 'Beef noodle soup', hu: 'Marhahúsos tésztaleves' },
        ['celery', 'gluten', 'soy'],
        {
          en: 'Clear broth with star anise, wheat noodles and pak choi.',
          hu: 'Tiszta, csillagánizsos leves búzatésztával és bordás kellel.',
        },
      ),
      dish(
        3390,
        { en: 'Dan dan noodles', hu: 'Dan dan tészta' },
        ['gluten', 'peanuts', 'sesame', 'soy'],
        {
          en: 'Minced pork, sesame paste and Sichuan pepper.',
          hu: 'Darált sertéshús, szezámkrém és szecsuáni bors.',
        },
      ),
      dish(2890, { en: 'Egg fried rice', hu: 'Tojásos pirított rizs' }, [
        'eggs',
        'gluten',
        'sesame',
        'soy',
      ]),
      dish(
        3190,
        { en: 'Rice noodles with tofu', hu: 'Rizstészta tofuval' },
        ['gluten', 'soy'],
        {
          en: 'With bean sprouts, carrots and lime. Vegan.',
          hu: 'Babcsírával, répával és lime-mal. Vegán.',
        },
        { isAvailable: false },
      ),
    ]),
    category('For the table', 'Az asztal közepére', [
      dish(
        1590,
        { en: 'Smashed cucumber salad', hu: 'Tört uborkasaláta' },
        ['gluten', 'sesame', 'soy'],
        {
          en: 'Garlic, rice vinegar and sesame oil.',
          hu: 'Fokhagyma, rizsecet és szezámolaj.',
        },
      ),
      dish(1790, { en: 'Edamame with sea salt', hu: 'Edamame tengeri sóval' }, [
        'soy',
      ]),
      dish(
        2290,
        { en: 'Aubergine in garlic sauce', hu: 'Fokhagymás padlizsán' },
        ['gluten', 'soy'],
        {
          hu: 'Puhára sütve, sűrű, édes-savanykás szószban.',
        },
      ),
    ]),
    category('Sweets and drinks', 'Édesség és ital', [
      dish(1490, { en: 'Mango pudding', hu: 'Mangópuding' }, ['milk']),
      dish(
        1690,
        { en: 'Sesame balls with red bean', hu: 'Szezámgolyó vörösbabkrémmel' },
        ['sesame'],
        {
          en: 'Three pieces, served hot.',
          hu: 'Három darab, forrón.',
        },
      ),
      dish(990, { en: 'Jasmine tea, pot', hu: 'Jázmintea, kanna' }, []),
      dish(1290, { en: 'Iced lychee tea', hu: 'Jeges licsitea' }, []),
    ]),
  ],
};
