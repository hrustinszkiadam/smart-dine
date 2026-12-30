import {
  category,
  dish,
  hungary,
  open,
  type SeedRestaurant,
} from '../build.js';
import { photos } from '@smartdine/contracts';
import { gardenRoom } from '../rooms.js';

export const kilencEvezo: SeedRestaurant = {
  ...hungary,
  ...gardenRoom,
  slug: 'kilenc-evezo',
  name: 'Kilenc Evező',
  city: 'gyor',
  cuisine: 'hungarian',
  priceLevel: 2,
  photo: photos.terrace,
  summary: {
    en: 'River fish, duck and seasonal vegetables on a wooden terrace by the water.',
    hu: 'Folyami hal, kacsa és szezonális zöldségek, vízparti faterasszal.',
  },
  description: {
    en: 'We cook Hungarian food with a lighter hand: more fish and vegetables, less lard. In summer most people sit on the terrace and watch the rowers. The indoor room, which you see on the plan, is open all year.',
    hu: 'Magyar ételeket főzünk, könnyedebben: több hallal és zöldséggel, kevesebb zsírral. Nyáron a legtöbben a teraszon ülnek, és az evezősöket nézik. A benti terem, amit az alaprajzon látsz, egész évben nyitva van.',
  },
  address: 'Evezőlapát sor 9',
  postalCode: '9025',
  phone: '+36 96 055 101',
  latitude: 47.68711,
  longitude: 17.62917,
  depositPerGuest: null,
  openingHours: [
    ...open([3, 4], '11:30', '21:00'),
    ...open([5, 6], '11:30', '22:30'),
    ...open([7], '11:30', '20:00'),
  ],
  closures: [
    {
      date: '2027-10-23',
      reason: { en: 'National holiday', hu: 'Nemzeti ünnep' },
    },
    {
      date: '2027-11-05',
      reason: { en: 'Private event', hu: 'Zártkörű rendezvény' },
    },
  ],
  menu: [
    category('Starters and soups', 'Előételek és levesek', [
      dish(
        2290,
        { en: 'Chilled fruit soup', hu: 'Hideg gyümölcsleves' },
        ['milk'],
        {
          en: 'Sour cherry with cinnamon and cream.',
          hu: 'Meggyből, fahéjjal és tejszínnel.',
        },
      ),
      dish(
        2690,
        { en: 'Clear duck soup', hu: 'Kacsaerőleves' },
        ['celery', 'eggs', 'gluten'],
        {
          en: 'With thin noodles and root vegetables.',
          hu: 'Cérnametélttel és gyökérzöldségekkel.',
        },
      ),
      dish(
        3290,
        {
          en: 'Smoked trout, cucumber salad',
          hu: 'Füstölt pisztráng uborkasalátával',
        },
        ['fish', 'milk'],
        {
          en: 'With dill, sour cream and lemon.',
          hu: 'Kaporral, tejföllel és citrommal.',
        },
      ),
    ]),
    category('Main courses', 'Főételek', [
      dish(
        5490,
        {
          en: 'Zander fillet, parsley potatoes',
          hu: 'Süllőfilé petrezselymes krumplival',
        },
        ['fish', 'gluten', 'milk'],
        {
          en: 'Fried in butter with a light dusting of flour.',
          hu: 'Leheletnyi lisztben forgatva, vajban sütve.',
        },
      ),
      dish(
        4990,
        {
          en: 'Crispy catfish, pickled vegetables',
          hu: 'Ropogós harcsa savanyított zöldségekkel',
        },
        ['eggs', 'fish', 'gluten', 'mustard'],
      ),
      dish(
        5890,
        { en: 'Duck leg, steamed cabbage', hu: 'Kacsacomb párolt káposztával' },
        ['eggs', 'gluten'],
        {
          en: 'With potato noodles fried in duck fat.',
          hu: 'Kacsazsíron pirított nudlival.',
        },
      ),
      dish(
        5290,
        { en: 'Veal paprikash', hu: 'Borjúpaprikás' },
        ['eggs', 'gluten', 'milk'],
        {
          hu: 'Tejfölös szaftban, vajas galuskával.',
        },
      ),
      dish(
        3890,
        { en: 'Stuffed kohlrabi', hu: 'Töltött karalábé' },
        ['celery', 'gluten', 'milk'],
        {
          en: 'Filled with mushrooms and rice, in a dill sauce. Vegetarian.',
          hu: 'Gombás rizzsel töltve, kapros mártással. Vegetáriánus.',
        },
        { isAvailable: false },
      ),
    ]),
    category('Desserts', 'Desszertek', [
      dish(2190, { en: 'Floating island', hu: 'Madártej' }, ['eggs', 'milk'], {
        en: 'Soft meringue on cold vanilla custard.',
        hu: 'Puha tojáshab hideg vaníliasodóban.',
      }),
      dish(2390, { en: 'Poppy seed bread pudding', hu: 'Mákos guba' }, [
        'eggs',
        'gluten',
        'milk',
      ]),
    ]),
    category('Drinks', 'Italok', [
      dish(1190, { en: 'Mint lemonade', hu: 'Mentás limonádé' }, []),
      dish(
        1490,
        {
          en: 'Riesling from Pannonhalma, 0.15 l',
          hu: 'Pannonhalmi rajnai rizling, 0,15 l',
        },
        ['sulphites'],
      ),
      dish(1190, { en: 'Lager, 0.5 l', hu: 'Világos sör, 0,5 l' }, ['gluten']),
    ]),
  ],
};
