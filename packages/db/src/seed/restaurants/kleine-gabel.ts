import {
  austria,
  category,
  dish,
  open,
  type SeedRestaurant,
} from '../build.js';
import { photos } from '@smartdine/contracts';
import { cornerRoom } from '../rooms.js';

export const kleineGabel: SeedRestaurant = {
  ...austria,
  ...cornerRoom,
  slug: 'kleine-gabel',
  name: 'Kleine Gabel',
  city: 'vienna',
  cuisine: 'wine-bar',
  priceLevel: 3,
  photo: photos.chandelier,
  summary: {
    en: 'Small plates and forty Austrian wines by the glass.',
    hu: 'Kis tányérok és negyven osztrák bor, pohárral is.',
  },
  description: {
    en: 'A red room with armchairs, a long bar and a chandelier that is a little too big for it. The menu shows a few of our forty wines, and the full list is at the bar. Plates are small, so order two or three each and share.',
    hu: 'Vörös falú terem fotelekkel, hosszú bárpulttal és egy csillárral, ami kicsit nagy ide. Az étlapon csak néhányat látsz a negyven borból, a teljes listát a pultnál találod. A tányérok kicsik: rendeljetek fejenként kettőt-hármat, és osszátok meg.',
  },
  address: 'Kleine Gabelgasse 7',
  postalCode: '1060',
  phone: '+43 1 055 0101',
  latitude: 48.19739,
  longitude: 16.35252,
  depositPerGuest: 15,
  openingHours: [
    ...open([1, 2, 3, 4], '17:00', '00:00'),
    ...open([5, 6], '17:00', '01:30'),
  ],
  closures: [
    {
      date: '2027-10-26',
      reason: { en: 'Austrian National Day', hu: 'Osztrák nemzeti ünnep' },
    },
    { date: '2027-12-24', reason: { en: 'Christmas Eve', hu: 'Szenteste' } },
  ],
  menu: [
    category('White and sparkling, 0.125 l', 'Fehér és pezsgő, 0,125 l', [
      dish(
        6.9,
        { en: 'Grüner Veltliner, Kamptal', hu: 'Grüner Veltliner, Kamptal' },
        ['sulphites'],
        {
          en: 'White pepper and citrus.',
          hu: 'Fehér bors és citrus.',
        },
      ),
      dish(
        8.9,
        { en: 'Riesling, Wachau', hu: 'Rizling, Wachau' },
        ['sulphites'],
        {
          en: 'Apricot and wet stone, bone dry.',
          hu: 'Sárgabarack és nedves kő, csontszáraz.',
        },
      ),
      dish(
        6.5,
        { en: 'Wiener Gemischter Satz', hu: 'Wiener Gemischter Satz' },
        ['sulphites'],
        {
          en: 'Several grapes grown, picked and pressed together in Vienna.',
          hu: 'Többféle bécsi szőlő, együtt szüretelve és együtt préselve.',
        },
      ),
      dish(8.5, { en: 'Sekt Brut', hu: 'Brut pezsgő' }, ['sulphites']),
    ]),
    category('Red, 0.125 l', 'Vörös, 0,125 l', [
      dish(
        6.9,
        { en: 'Zweigelt, Carnuntum', hu: 'Zweigelt, Carnuntum' },
        ['sulphites'],
        {
          en: 'Juicy cherry, served slightly cool.',
          hu: 'Lédús cseresznye, enyhén hűtve.',
        },
      ),
      dish(
        8.9,
        { en: 'Blaufränkisch, Burgenland', hu: 'Kékfrankos, Burgenland' },
        ['sulphites'],
        {
          en: 'Dark berries, spice and firm tannins.',
        },
      ),
    ]),
    category('Cold small plates', 'Hideg kis tányérok', [
      dish(
        9.5,
        { en: 'Liptauer with rye bread', hu: 'Körözött rozskenyérrel' },
        ['gluten', 'milk', 'mustard'],
        {
          en: 'Curd cheese with paprika, capers and chives.',
          hu: 'Paprikával, kapribogyóval és snidlinggel.',
        },
      ),
      dish(
        14.5,
        { en: 'Cured char, buttermilk', hu: 'Pácolt szaibling íróval' },
        ['fish', 'milk'],
        {
          en: 'With dill oil and radish.',
          hu: 'Kaporolajjal és retekkel.',
        },
      ),
      dish(
        16.9,
        { en: 'Austrian cheese, five pieces', hu: 'Osztrák sajtok, öt darab' },
        ['gluten', 'milk', 'nuts'],
        {
          en: 'With walnut bread and quince.',
          hu: 'Diós kenyérrel és birssel.',
        },
      ),
    ]),
    category('Warm small plates', 'Meleg kis tányérok', [
      dish(
        13.5,
        {
          en: 'Beef broth with sliced pancakes',
          hu: 'Marhaerőleves palacsintacsíkokkal',
        },
        ['celery', 'eggs', 'gluten', 'milk'],
        {
          en: 'Poured at the table.',
          hu: 'Az asztalnál öntjük fel.',
        },
      ),
      dish(
        18.5,
        {
          en: 'Small schnitzel, lingonberries',
          hu: 'Kis bécsi szelet vörösáfonyával',
        },
        ['eggs', 'gluten', 'milk'],
        {
          en: 'Veal, fried in clarified butter.',
          hu: 'Borjúból, tisztított vajban sütve.',
        },
      ),
      dish(
        15.9,
        {
          en: 'Cheese dumplings, brown butter',
          hu: 'Sajtos gombóc barnított vajjal',
        },
        ['eggs', 'gluten', 'milk'],
      ),
      dish(
        19.5,
        { en: 'Venison with celeriac', hu: 'Szarvas zellerrel' },
        ['celery', 'milk', 'sulphites'],
        {
          en: 'Saddle of venison, juniper and a spoon of cranberry.',
          hu: 'Szarvasgerinc borókával és egy kanál áfonyával.',
        },
        { isAvailable: false },
      ),
    ]),
    category('Sweet', 'Édesség', [
      dish(
        9.9,
        {
          en: 'Curd cheese dumpling, plum compote',
          hu: 'Túrógombóc szilvakompóttal',
        },
        ['eggs', 'gluten', 'milk'],
      ),
      dish(
        9.5,
        {
          en: 'Trockenbeerenauslese, 0.05 l',
          hu: 'Trockenbeerenauslese, 0,05 l',
        },
        ['sulphites'],
        {
          en: 'A very sweet wine from the eastern shore of Lake Neusiedl.',
          hu: 'Nagyon édes bor a Fertő tó keleti partjáról.',
        },
      ),
    ]),
  ],
};
