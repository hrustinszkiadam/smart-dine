import {
  category,
  dish,
  hungary,
  open,
  type SeedRestaurant,
} from '../build.js';
import { photos } from '@smartdine/contracts';
import { cornerRoom } from '../rooms.js';

export const rozsdasBogracs: SeedRestaurant = {
  ...hungary,
  ...cornerRoom,
  slug: 'rozsdas-bogracs',
  name: 'Rozsdás Bogrács',
  city: 'szeged',
  cuisine: 'hungarian',
  priceLevel: 1,
  photo: photos.macaroni,
  summary: {
    en: 'Fish soup, stews and noodles, served in the pot they were cooked in.',
    hu: 'Halászlé, pörköltek és tésztaételek, abban az edényben, amelyikben készültek.',
  },
  description: {
    en: 'Home cooking in generous portions, brought to the table in small cauldrons and iron pans. The fish soup is thick and comes with hot paprika on the side, so you decide how strong it gets. We close between lunch and dinner to cook the next pots.',
    hu: 'Házias ételek rendes adagokban, kis bográcsban vagy vasserpenyőben az asztalodra téve. A halászlé sűrű, a csípős paprikát külön adjuk hozzá, így te döntöd el, mennyire legyen erős. Ebéd és vacsora között bezárunk, olyankor főzzük a következő adagokat.',
  },
  address: 'Halszálka utca 15',
  postalCode: '6725',
  phone: '+36 62 055 103',
  latitude: 46.24108,
  longitude: 20.13623,
  depositPerGuest: null,
  openingHours: [
    ...open([1, 2, 3, 4, 5], '11:30', '15:00'),
    ...open([1, 2, 3, 4, 5], '17:30', '21:30'),
    ...open([6], '12:00', '22:00'),
    ...open([7], '12:00', '16:00'),
  ],
  closures: [
    {
      date: '2027-01-29',
      reason: { en: 'Kitchen repairs', hu: 'Konyhafelújítás' },
    },
  ],
  menu: [
    category('Soups', 'Levesek', [
      dish(
        2890,
        { en: 'Fish soup with carp', hu: 'Pontyhalászlé' },
        ['fish', 'gluten'],
        {
          en: 'Thick and red, with a carp fillet and white bread.',
          hu: 'Sűrű és piros, pontyfilével és fehér kenyérrel.',
        },
      ),
      dish(
        3390,
        { en: 'Mixed fish soup', hu: 'Vegyes halászlé' },
        ['fish', 'gluten'],
        {
          en: 'Carp, catfish and roe.',
          hu: 'Ponty, harcsa és ikra.',
        },
        { isAvailable: false },
      ),
      dish(
        1990,
        { en: 'Bean soup with smoked knuckle', hu: 'Csülkös bableves' },
        ['celery', 'eggs', 'gluten', 'milk'],
        {
          en: 'With pinched noodles and sour cream.',
          hu: 'Csipetkével és tejföllel.',
        },
      ),
    ]),
    category('Stews', 'Pörköltek', [
      dish(
        3290,
        { en: 'Beef stew with egg barley', hu: 'Marhapörkölt tarhonyával' },
        ['eggs', 'gluten'],
        {
          en: 'Shin of beef, cooked slowly in its own juice.',
          hu: 'Marhalábszár, saját levében, lassan főzve.',
        },
      ),
      dish(
        2990,
        {
          en: 'Chicken paprikash with dumplings',
          hu: 'Csirkepaprikás galuskával',
        },
        ['eggs', 'gluten', 'milk'],
      ),
      dish(
        3190,
        { en: 'Rooster stew in red wine', hu: 'Boros kakaspörkölt' },
        ['sulphites'],
        {
          hu: 'Főtt krumplival. A csontra figyelj!',
        },
      ),
      dish(
        2490,
        { en: 'Mushroom stew', hu: 'Gombapörkölt' },
        ['eggs', 'gluten', 'milk'],
        {
          en: 'With dumplings and sour cream.',
          hu: 'Galuskával és tejföllel.',
        },
      ),
    ]),
    category('From the pan', 'Serpenyőből', [
      dish(
        2590,
        {
          en: 'Skillet macaroni with cheese and herbs',
          hu: 'Serpenyős makaróni sajttal és zöldfűszerekkel',
        },
        ['gluten', 'milk'],
        {
          en: 'Baked in a small iron pan until the edges are crisp.',
          hu: 'Kis vasserpenyőben sütve, ropogós széllel.',
        },
        { photo: photos.macaroni },
      ),
      dish(
        2390,
        {
          en: 'Curd noodles with bacon',
          hu: 'Túrós csusza pirított szalonnával',
        },
        ['eggs', 'gluten', 'milk'],
      ),
      dish(
        3490,
        {
          en: 'Fried carp, potato salad',
          hu: 'Rántott ponty krumplisalátával',
        },
        ['eggs', 'fish', 'gluten', 'mustard'],
      ),
    ]),
    category('Desserts and drinks', 'Desszertek és italok', [
      dish(
        1490,
        { en: 'Pancakes with apricot jam', hu: 'Baracklekváros palacsinta' },
        ['eggs', 'gluten', 'milk'],
        {
          en: 'Two pieces. Ask for cocoa if you prefer.',
          hu: 'Két darab. Kakaósan is kérheted.',
        },
      ),
      dish(
        1590,
        {
          en: 'Curd dumplings with plum sauce',
          hu: 'Túrógombóc szilvaszósszal',
        },
        ['gluten', 'milk', 'eggs'],
        {
          en: 'Rolled in buttered breadcrumbs.',
          hu: 'Vajas morzsába forgatva.',
        },
      ),
      dish(690, { en: 'Raspberry soda', hu: 'Málnaszörp szódával' }, []),
      dish(890, { en: 'Draft beer, 0.5 l', hu: 'Csapolt sör, 0,5 l' }, [
        'gluten',
      ]),
    ]),
  ],
};
