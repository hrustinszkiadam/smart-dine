import {
  category,
  dish,
  hungary,
  open,
  type SeedRestaurant,
} from '../build.js';
import { photos } from '@smartdine/contracts';
import { longHall } from '../rooms.js';

export const teglagyar: SeedRestaurant = {
  ...hungary,
  ...longHall,
  slug: 'teglagyar',
  name: 'Téglagyár Bisztró',
  city: 'szeged',
  cuisine: 'bistro',
  priceLevel: 2,
  photo: photos.brickRoom,
  summary: {
    en: 'Breakfast until noon, dinner at long shared tables.',
    hu: 'Délig reggeli, este vacsora hosszú, közös asztaloknál.',
  },
  description: {
    en: 'A big, loud brick room with three long tables by the windows. In the morning people work here over coffee. In the evening the laptops go away and the plates get bigger. You may share a table with strangers, and there are smaller ones at the back if you would rather not.',
    hu: 'Nagy, zajos téglafalú terem, az ablakok mellett három hosszú asztallal. Délelőtt sokan itt dolgoznak egy kávé mellett, este aztán elkerülnek a laptopok, és nagyobb tányérok jönnek. Könnyen lehet, hogy idegenekkel ülsz egy asztalhoz. Ha ehhez nincs kedved, hátrébb találsz kisebbeket is.',
  },
  address: 'Vályogvető köz 2',
  postalCode: '6721',
  phone: '+36 62 055 102',
  latitude: 46.2584,
  longitude: 20.15015,
  depositPerGuest: null,
  openingHours: [
    ...open([1, 2, 3, 4], '08:00', '22:00'),
    ...open([5, 6], '08:00', '23:30'),
    ...open([7], '08:00', '16:00'),
  ],
  closures: [
    { date: '2027-05-01', reason: { en: 'Labor Day', hu: 'A munka ünnepe' } },
  ],
  menu: [
    category('Breakfast until noon', 'Reggeli délig', [
      dish(
        2290,
        { en: 'Scrambled eggs with sausage', hu: 'Rántotta kolbásszal' },
        ['eggs', 'gluten', 'milk'],
        {
          en: 'Three eggs, spicy sausage and toast.',
          hu: 'Három tojás, csípős kolbász és pirítós.',
        },
      ),
      dish(
        1990,
        { en: 'French toast with sour cherries', hu: 'Bundás kenyér meggyel' },
        ['eggs', 'gluten', 'milk'],
        {
          en: 'Sweet, with cinnamon and yogurt.',
          hu: 'Édesen, fahéjjal és joghurttal.',
        },
      ),
      dish(
        1890,
        {
          en: 'Hummus and vegetables on rye',
          hu: 'Hummuszos rozskenyér zöldségekkel',
        },
        ['gluten', 'sesame'],
        {
          en: 'Vegan, and quick if you are in a hurry.',
          hu: 'Vegán, és gyorsan megvan, ha sietsz.',
        },
      ),
    ]),
    category('Main courses', 'Főételek', [
      dish(
        3890,
        { en: 'Brick House burger', hu: 'Téglagyár burger' },
        ['eggs', 'gluten', 'milk', 'mustard', 'sesame'],
        {
          en: 'Beef, smoked cheese, pickles and thick-cut chips.',
          hu: 'Marhahús, füstölt sajt, uborka és vastagra vágott sült krumpli.',
        },
      ),
      dish(
        4490,
        {
          en: 'Chicken supreme, corn and lime',
          hu: 'Csirkemell kukoricával és lime-mal',
        },
        ['milk'],
      ),
      dish(
        4990,
        { en: 'Pork ribs, plum glaze', hu: 'Oldalas szilvás mázban' },
        ['mustard', 'soy', 'gluten'],
        {
          en: 'Baked slowly, then finished on the grill.',
          hu: 'Lassan sütve, a végén grillen megpirítva.',
        },
      ),
      dish(
        3490,
        {
          en: 'Lentil stew with roasted roots',
          hu: 'Lencseragu sült gyökérzöldségekkel',
        },
        ['celery', 'mustard'],
        {
          hu: 'Mustáros-ecetes öntettel, zöldfűszerekkel. Vegán.',
        },
      ),
    ]),
    category('Desserts', 'Desszertek', [
      dish(1790, { en: 'Curd cheese cake', hu: 'Túrótorta' }, [
        'eggs',
        'gluten',
        'milk',
      ]),
      dish(
        1890,
        { en: 'Peanut butter brownie', hu: 'Mogyoróvajas brownie' },
        ['eggs', 'gluten', 'milk', 'peanuts'],
        null,
        { isAvailable: false },
      ),
    ]),
    category('Coffee and drinks', 'Kávé és italok', [
      dish(690, { en: 'Espresso', hu: 'Eszpresszó' }, []),
      dish(1190, { en: 'Cappuccino', hu: 'Cappuccino' }, ['milk'], {
        en: 'Oat milk costs nothing extra. It contains gluten.',
        hu: 'Zabtejjel is kérheted felár nélkül, abban viszont van glutén.',
      }),
      dish(1290, { en: 'Raspberry lemonade', hu: 'Málnás limonádé' }, []),
      dish(1390, { en: 'Pale ale, 0.4 l', hu: 'Pale ale, 0,4 l' }, ['gluten']),
    ]),
  ],
};
