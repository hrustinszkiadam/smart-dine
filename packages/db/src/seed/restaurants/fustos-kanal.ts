import {
  category,
  dish,
  hungary,
  open,
  type SeedRestaurant,
} from '../build.js';
import { photos } from '@smartdine/contracts';
import { hearthRoom } from '../rooms.js';

export const fustosKanal: SeedRestaurant = {
  ...hungary,
  ...hearthRoom,
  slug: 'fustos-kanal',
  name: 'Füstös Kanál',
  city: 'budapest',
  cuisine: 'hungarian',
  priceLevel: 2,
  photo: photos.steak,
  summary: {
    en: 'Slow-cooked meat, smoked paprika and a wood fire you can sit next to.',
    hu: 'Lassan sült húsok, füstölt paprika és nyílt tűz, ami mellé le is ülhetsz.',
  },
  description: {
    en: 'The fire is lit in the morning, and the beef cheek and goose legs spend most of the day beside it. The menu is short and Hungarian, with a pot of goulash always on the stove. Tables 7 and 11 are closest to the kitchen, if you like to watch.',
    hu: 'Reggel begyújtunk, a marhapofa és a libacomb pedig szinte egész nap a tűz mellett puhul. Az étlap rövid és magyaros, gulyás mindig van a tűzhelyen. Ha szívesen nézed, ahogy főzünk, kérd a 7-es vagy a 11-es asztalt, azok vannak legközelebb a konyhához.',
  },
  address: 'Füstös köz 4',
  postalCode: '1074',
  phone: '+36 1 055 0101',
  latitude: 47.50102,
  longitude: 19.07571,
  depositPerGuest: 2000,
  openingHours: [
    ...open([2, 3, 4], '12:00', '22:00'),
    ...open([5, 6], '12:00', '23:30'),
    ...open([7], '12:00', '21:00'),
  ],
  closures: [
    {
      date: '2027-03-28',
      reason: { en: 'Easter Sunday', hu: 'Húsvétvasárnap' },
    },
    { date: '2027-12-24', reason: { en: 'Christmas Eve', hu: 'Szenteste' } },
  ],
  menu: [
    category('Soups and starters', 'Levesek és előételek', [
      dish(
        2490,
        { en: 'Goulash soup', hu: 'Gulyásleves' },
        ['celery', 'eggs', 'gluten'],
        {
          en: 'Beef shin, potatoes, root vegetables and pinched noodles.',
          hu: 'Marhalábszár, krumpli, zöldségek és csipetke.',
        },
      ),
      dish(
        2690,
        { en: 'Wild mushroom soup', hu: 'Erdei gombaleves' },
        ['celery', 'gluten', 'milk'],
        {
          en: 'With sour cream, tarragon and toast.',
          hu: 'Tejföllel, tárkonnyal és pirítóssal.',
        },
      ),
      dish(
        3290,
        { en: 'Baked goat cheese, beetroot', hu: 'Sült kecskesajt céklával' },
        ['milk', 'nuts'],
        {
          en: 'Beetroot baked in the embers, walnuts and honey.',
          hu: 'Parázsban sült cékla, dió és méz.',
        },
      ),
      dish(
        3490,
        { en: 'Bone marrow on toast', hu: 'Velős pirítós' },
        ['gluten'],
        {
          hu: 'Sült csontvelő, lilahagyma és füstölt só, kovászos kenyéren.',
        },
      ),
    ]),
    category('From the fire', 'A tűzről', [
      dish(
        6490,
        { en: 'Smoked beef cheek, barley', hu: 'Füstölt marhapofa gerslivel' },
        ['celery', 'gluten', 'sulphites'],
        {
          en: 'Cooked for ten hours in red wine.',
          hu: 'Tíz órán át, vörösborban párolva.',
        },
      ),
      dish(
        6890,
        { en: 'Goose leg, red cabbage', hu: 'Libacomb párolt káposztával' },
        ['milk'],
        {
          en: 'With onion mash and crisp skin.',
          hu: 'Hagymás törtkrumplival, ropogós bőrrel.',
        },
      ),
      dish(
        7490,
        {
          en: 'Rump steak, soft egg and tomatoes',
          hu: 'Marhafartő lágy tojással és paradicsommal',
        },
        ['eggs'],
        {
          en: 'Grilled with rosemary, served pink unless you ask otherwise.',
          hu: 'Rozmaringgal grillezve. Rózsaszínre sütjük, ha nem kéred másképp.',
        },
        { photo: photos.steak },
      ),
      dish(
        8990,
        { en: 'Tenderloin with bone marrow', hu: 'Bélszín csontvelővel' },
        ['celery', 'milk', 'sulphites'],
        {
          en: 'With potato purée and a red wine sauce.',
          hu: 'Krumplipürével és vörösboros mártással.',
        },
        { isAvailable: false },
      ),
    ]),
    category('From the pot', 'A fazékból', [
      dish(
        5890,
        {
          en: 'Catfish paprikash, curd noodles',
          hu: 'Harcsapaprikás túrós csuszával',
        },
        ['eggs', 'fish', 'gluten', 'milk'],
        {
          en: 'With sour cream, and bacon on the noodles. Ask for it without if you prefer.',
          hu: 'Tejfölösen, a csuszán pirított szalonnával. Kérheted szalonna nélkül is.',
        },
      ),
      dish(
        3990,
        { en: 'Fried cheese, tartare sauce', hu: 'Rántott sajt tartárral' },
        ['eggs', 'gluten', 'milk', 'mustard'],
        {
          en: 'Trappist cheese in breadcrumbs, with rice.',
          hu: 'Trappista sajt, rizzsel.',
        },
      ),
    ]),
    category('Sides and sweets', 'Köretek és desszertek', [
      dish(
        1290,
        { en: 'Pickles from the cellar', hu: 'Pincei savanyúság' },
        ['mustard'],
        {
          en: 'Gherkins, cabbage and small peppers from our own jars.',
          hu: 'Uborka, káposzta és almapaprika, saját eltevésből.',
        },
      ),
      dish(1190, { en: 'Buttered dumplings', hu: 'Vajas galuska' }, [
        'eggs',
        'gluten',
        'milk',
      ]),
      dish(
        2290,
        { en: 'Somló sponge dumplings', hu: 'Somlói galuska' },
        ['eggs', 'gluten', 'milk', 'nuts'],
        {
          en: 'Sponge cake, walnuts, raisins, chocolate sauce and whipped cream.',
          hu: 'Piskóta, dió, mazsola, csokiöntet és tejszínhab.',
        },
      ),
    ]),
    category('Drinks', 'Italok', [
      dish(1190, { en: 'Elderflower lemonade', hu: 'Bodzás limonádé' }, []),
      dish(
        1590,
        { en: 'Kadarka, 0.1 l', hu: 'Kadarka, 0,1 l' },
        ['sulphites'],
        {
          en: 'A light, spicy red from Szekszárd.',
          hu: 'Könnyű, fűszeres szekszárdi vörös.',
        },
      ),
      dish(7900, { en: 'Kadarka, 0.75 l', hu: 'Kadarka, 0,75 l' }, [
        'sulphites',
      ]),
    ]),
  ],
};
