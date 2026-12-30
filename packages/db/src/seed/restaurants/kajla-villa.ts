import {
  category,
  dish,
  hungary,
  open,
  type SeedRestaurant,
} from '../build.js';
import { photos } from '@smartdine/contracts';
import { gardenRoom } from '../rooms.js';

export const kajlaVilla: SeedRestaurant = {
  ...hungary,
  ...gardenRoom,
  slug: 'kajla-villa',
  name: 'Kajla Villa',
  city: 'budapest',
  cuisine: 'bistro',
  priceLevel: 3,
  photo: photos.gnocchi,
  summary: {
    en: 'A bright bistro where vegetables get as much attention as the meat.',
    hu: 'Világos bisztró, ahol a zöldség is annyi figyelmet kap, mint a hús.',
  },
  description: {
    en: 'The name means crooked fork, and there is one on every table. We cook a short menu around what is in season and change a few plates every month. On weekends we open for a long, slow breakfast and close in the afternoon.',
    hu: 'Minden asztalon van egy kajla villa, innen a név. Rövid étlappal dolgozunk, az évszakhoz igazodva, és havonta cserélünk rajta néhány fogást. Hétvégén ráérős reggelivel nyitunk, és délután már zárunk.',
  },
  address: 'Citromhéj utca 17',
  postalCode: '1024',
  phone: '+36 1 055 0104',
  latitude: 47.51139,
  longitude: 19.02491,
  depositPerGuest: 3000,
  openingHours: [
    ...open([3, 4, 5], '12:00', '22:30'),
    ...open([6, 7], '09:00', '16:00'),
  ],
  closures: [
    {
      date: '2027-03-15',
      reason: { en: 'National holiday', hu: 'Nemzeti ünnep' },
    },
    {
      date: '2027-07-14',
      reason: { en: 'Private event', hu: 'Zártkörű rendezvény' },
    },
  ],
  menu: [
    category('Weekend breakfast', 'Hétvégi reggeli', [
      dish(
        3490,
        {
          en: 'Eggs on sourdough with yogurt',
          hu: 'Tojás kovászos kenyéren, joghurttal',
        },
        ['eggs', 'gluten', 'milk'],
        {
          en: 'Two poached eggs, garlic yogurt and paprika butter.',
          hu: 'Két buggyantott tojás, fokhagymás joghurt és paprikás vaj.',
        },
      ),
      dish(
        2990,
        { en: 'Baked oats with plums', hu: 'Sült zabkása szilvával' },
        ['gluten', 'milk', 'nuts'],
        {
          en: 'With hazelnuts and cold cream.',
          hu: 'Mogyoróval és hideg tejszínnel.',
        },
      ),
    ]),
    category('Small plates', 'Kis tányérok', [
      dish(
        3290,
        {
          en: 'Celeriac soup, brown butter',
          hu: 'Zellerkrémleves barnított vajjal',
        },
        ['celery', 'milk'],
      ),
      dish(
        3890,
        {
          en: 'Leeks with mustard and egg',
          hu: 'Póréhagyma mustárral és tojással',
        },
        ['eggs', 'mustard', 'sulphites'],
        {
          en: 'Soft leeks served cold with a sharp dressing.',
          hu: 'Puhára főtt póré hidegen, karakteres öntettel.',
        },
      ),
      dish(
        4490,
        { en: 'Trout tartare, horseradish', hu: 'Pisztrángtatár tormával' },
        ['fish', 'milk', 'sulphites'],
        {
          hu: 'Kovászolt uborkával és kaporolajjal.',
        },
      ),
    ]),
    category('Main courses', 'Főételek', [
      dish(
        6290,
        {
          en: 'Lemon gnocchi, rocket and almonds',
          hu: 'Citromos gnocchi rukkolával és mandulával',
        },
        ['eggs', 'gluten', 'milk', 'nuts'],
        {
          en: 'Long potato gnocchi in lemon butter with mint.',
          hu: 'Hosszúkás krumplignocchi citromos vajban, mentával.',
        },
        { photo: photos.gnocchi },
      ),
      dish(
        8490,
        {
          en: 'Duck breast, pumpkin and plums',
          hu: 'Kacsamell sütőtökkel és szilvával',
        },
        ['celery', 'milk', 'sulphites'],
        {
          en: 'Served pink, with a sauce made from the bones.',
          hu: 'Rózsaszínre sütve, a csontokból főzött mártással.',
        },
      ),
      dish(
        8990,
        { en: 'Zander with white beans', hu: 'Fogasfilé fehérbabbal' },
        ['fish', 'milk'],
        {
          en: 'Fried on the skin, with parsley and lemon.',
          hu: 'Bőrén sütve, petrezselyemmel és citrommal.',
        },
      ),
      dish(
        5890,
        { en: 'Whole roasted cauliflower', hu: 'Egészben sült karfiol' },
        ['nuts', 'sesame'],
        {
          en: 'With tahini, pomegranate and hazelnuts. Vegan.',
          hu: 'Tahinivel, gránátalmával és mogyoróval. Vegán.',
        },
        { isAvailable: false },
      ),
    ]),
    category('Desserts', 'Desszertek', [
      dish(
        2890,
        { en: 'Chocolate cake with sour cream', hu: 'Csokitorta tejföllel' },
        ['eggs', 'milk'],
        {
          en: 'Made without flour.',
          hu: 'Liszt nélkül készül.',
        },
      ),
      dish(
        2790,
        { en: 'Apple tart, vanilla cream', hu: 'Almás pite vaníliakrémmel' },
        ['eggs', 'gluten', 'milk'],
      ),
    ]),
    category('Drinks', 'Italok', [
      dish(1390, { en: 'Flat white', hu: 'Flat white' }, ['milk']),
      dish(
        1590,
        { en: 'Rhubarb and ginger soda', hu: 'Rebarbarás-gyömbéres szóda' },
        [],
      ),
      dish(2490, { en: 'Dry Furmint, 0.15 l', hu: 'Száraz furmint, 0,15 l' }, [
        'sulphites',
      ]),
    ]),
  ],
};
