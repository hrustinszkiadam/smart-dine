import {
  austria,
  category,
  dish,
  open,
  type SeedRestaurant,
} from '../build.js';
import { photos } from '@smartdine/contracts';
import { gardenRoom } from '../rooms.js';

export const krummeTasse: SeedRestaurant = {
  ...austria,
  ...gardenRoom,
  slug: 'krumme-tasse',
  name: 'Krumme Tasse',
  city: 'vienna',
  cuisine: 'bistro',
  priceLevel: 2,
  photo: photos.coffee,
  summary: {
    en: 'A neighborhood bistro with good coffee, all-day breakfast and a different lunch every day.',
    hu: 'Környékbeli bisztró jó kávéval, egész napos reggelivel és mindennap más ebéddel.',
  },
  description: {
    en: 'We open early for coffee and stay open late on Thursdays and Fridays, when the kitchen serves dinner. Breakfast never stops, so eggs at five in the afternoon are fine. The cups really are crooked. A friend made them.',
    hu: 'Korán nyitunk a kávé miatt, csütörtökön és pénteken pedig este is maradunk, ilyenkor vacsorát is főzünk. A reggeli egész nap tart, úgyhogy délután ötkor is kérhetsz tojást. A csészék tényleg görbék, egy barátunk készítette őket.',
  },
  address: 'Kaffeelöffelgasse 12',
  postalCode: '1020',
  phone: '+43 1 055 0102',
  latitude: 48.22445,
  longitude: 16.37771,
  depositPerGuest: null,
  openingHours: [
    ...open([1, 2, 3], '07:30', '18:00'),
    ...open([4, 5], '07:30', '22:30'),
    ...open([6, 7], '09:00', '18:00'),
  ],
  closures: [
    {
      date: '2027-05-06',
      reason: { en: 'Ascension Day', hu: 'Áldozócsütörtök' },
    },
  ],
  menu: [
    category('Breakfast all day', 'Reggeli egész nap', [
      dish(
        9.8,
        { en: 'Two eggs in a glass', hu: 'Két tojás pohárban' },
        ['eggs', 'gluten', 'milk'],
        {
          en: 'Soft-boiled, with chives, butter and a roll.',
          hu: 'Lágyra főzve, snidlinggel, vajjal és zsemlével.',
        },
      ),
      dish(
        12.5,
        {
          en: 'Avocado and feta on sourdough',
          hu: 'Avokádós-fetás kovászos kenyér',
        },
        ['gluten', 'milk', 'sesame'],
        {
          en: 'With chili flakes and toasted seeds.',
          hu: 'Csilipehellyel és pirított magvakkal.',
        },
      ),
      dish(
        8.9,
        {
          en: 'Granola with yogurt and berries',
          hu: 'Granola joghurttal és bogyós gyümölcsökkel',
        },
        ['gluten', 'milk', 'nuts'],
      ),
    ]),
    category('Lunch and dinner', 'Ebéd és vacsora', [
      dish(
        14.9,
        { en: 'Potato goulash with sausage', hu: 'Krumpligulyás kolbásszal' },
        ['celery', 'gluten', 'mustard'],
        {
          en: 'The Viennese kind, thick and with marjoram.',
          hu: 'Bécsi módra, sűrűn és majorannával.',
        },
      ),
      dish(
        16.5,
        { en: 'Spinach dumplings', hu: 'Spenótos gombóc' },
        ['eggs', 'gluten', 'milk'],
        {
          en: 'With brown butter and mountain cheese.',
          hu: 'Barnított vajjal és hegyi sajttal.',
        },
      ),
      dish(
        19.8,
        {
          en: 'Boiled beef, chive sauce',
          hu: 'Főtt marhahús snidlinges mártással',
        },
        ['celery', 'eggs', 'gluten', 'milk', 'mustard'],
        {
          en: 'With roast potatoes and apple horseradish. Thursday and Friday evenings only.',
        },
      ),
      dish(
        13.9,
        {
          en: 'Warm lentil salad, goat cheese',
          hu: 'Langyos lencsesaláta kecskesajttal',
        },
        ['celery', 'milk', 'mustard', 'sulphites'],
      ),
    ]),
    category('Cakes', 'Sütemények', [
      dish(
        5.2,
        { en: 'Apple strudel', hu: 'Almás rétes' },
        ['gluten', 'milk'],
        {
          en: 'Whipped cream costs nothing extra.',
          hu: 'A tejszínhab ingyen jár hozzá.',
        },
      ),
      dish(
        4.9,
        { en: 'Poppy seed cake', hu: 'Mákos sütemény' },
        ['eggs', 'milk', 'nuts'],
        {
          en: 'Made with ground almonds instead of flour.',
          hu: 'Liszt helyett darált mandulával.',
        },
      ),
      dish(
        5.4,
        { en: 'Yeast bun with vanilla sauce', hu: 'Bukta vaníliaöntettel' },
        ['eggs', 'gluten', 'milk'],
        null,
        { isAvailable: false },
      ),
    ]),
    category('Coffee and drinks', 'Kávé és italok', [
      dish(3.2, { en: 'Espresso', hu: 'Eszpresszó' }, []),
      dish(4.7, { en: 'Melange', hu: 'Melange' }, ['milk'], {
        en: 'Espresso with hot milk and foam, the Viennese standard.',
        hu: 'Eszpresszó forró tejjel és tejhabbal, ahogy Bécsben szokás.',
      }),
      dish(4.9, { en: 'Flat white', hu: 'Flat white' }, ['milk']),
      dish(4.5, { en: 'Elderflower spritzer', hu: 'Bodzafröccs' }, []),
    ]),
  ],
};
