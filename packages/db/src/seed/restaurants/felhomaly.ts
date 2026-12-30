import {
  category,
  dish,
  hungary,
  open,
  type SeedRestaurant,
} from '../build.js';
import { photos } from '@smartdine/contracts';
import { snugRoom } from '../rooms.js';

export const felhomaly: SeedRestaurant = {
  ...hungary,
  ...snugRoom,
  slug: 'felhomaly',
  name: 'Félhomály Borbár',
  city: 'gyor',
  cuisine: 'wine-bar',
  priceLevel: 2,
  photo: photos.bareBulbs,
  summary: {
    en: 'Low light, a chalkboard of wines and plates for one or two.',
    hu: 'Kevés fény, krétatáblára írt borok és egy-két emberre szabott tányérok.',
  },
  description: {
    en: 'The day’s wines are on the chalkboard, mostly from the hills around Pannonhalma and Sopron. The menu lists the ones we always have. It is a quiet place, better for two than for ten, and the music stays low enough to talk.',
    hu: 'Az aznapi borokat a krétatáblán találod, a legtöbb Pannonhalma és Sopron környékéről jön. Az étlapon azok szerepelnek, amik mindig vannak. Csendes hely, inkább kettesben jó, mint tízesben, és a zene sem nyomja el a beszélgetést.',
  },
  address: 'Gyertyafény köz 8',
  postalCode: '9022',
  phone: '+36 96 055 103',
  latitude: 47.68823,
  longitude: 17.63425,
  depositPerGuest: null,
  openingHours: [
    ...open([3, 4], '16:00', '23:00'),
    ...open([5, 6], '16:00', '01:00'),
    ...open([7], '15:00', '21:00'),
  ],
  closures: [{ date: '2027-06-19', reason: null }],
  menu: [
    category('Wine by the glass, 0.1 l', 'Borok pohárral, 0,1 l', [
      dish(
        1190,
        { en: 'Pannonhalma Riesling', hu: 'Pannonhalmi rajnai rizling' },
        ['sulphites'],
        {
          en: 'Dry, with lime and green apple.',
          hu: 'Száraz, lime és zöldalma.',
        },
      ),
      dish(
        1090,
        { en: 'Tramini, Pannonhalma', hu: 'Tramini, Pannonhalma' },
        ['sulphites'],
        {
          en: 'Rose petals and spice, off-dry.',
          hu: 'Rózsaszirom és fűszerek, félszáraz.',
        },
      ),
      dish(
        1290,
        { en: 'Kékfrankos, Sopron', hu: 'Kékfrankos, Sopron' },
        ['sulphites'],
        {
          en: 'Sour cherry, pepper and a cool finish.',
          hu: 'Meggy, bors és hűvös lecsengés.',
        },
      ),
      dish(1690, { en: 'Pinot Noir, Etyek', hu: 'Pinot noir, Etyek' }, [
        'sulphites',
      ]),
      dish(
        1590,
        { en: 'Brut sparkling wine', hu: 'Brut pezsgő' },
        ['sulphites'],
        {
          hu: 'Palackban erjesztett, apró buborékokkal. Kezdésnek jó.',
        },
        { isAvailable: false },
      ),
    ]),
    category('Cold plates', 'Hideg tányérok', [
      dish(
        3290,
        { en: 'Three cheeses, pear chutney', hu: 'Három sajt körtecsatnival' },
        ['gluten', 'milk', 'mustard'],
        {
          en: 'One goat, one cow, one blue, with bread.',
          hu: 'Egy kecske, egy tehén és egy kék, kenyérrel.',
        },
      ),
      dish(
        2690,
        { en: 'Beetroot hummus and flatbread', hu: 'Céklás hummusz lepénnyel' },
        ['gluten', 'sesame'],
      ),
      dish(
        3490,
        { en: 'Beef tartare', hu: 'Tatárbifsztek' },
        ['eggs', 'fish', 'gluten', 'mustard'],
        {
          en: 'Mixed for you, with toast. Contains anchovies.',
          hu: 'Bekeverve hozzuk, pirítóssal. Szardella is van benne.',
        },
      ),
    ]),
    category('Warm plates', 'Meleg tányérok', [
      dish(
        3190,
        {
          en: 'Potatoes with melted raclette',
          hu: 'Krumpli olvasztott raclette sajttal',
        },
        ['milk', 'mustard'],
        {
          en: 'With gherkins and pearl onions.',
          hu: 'Csemegeuborkával és gyöngyhagymával.',
        },
      ),
      dish(
        3890,
        { en: 'Duck rillettes on toast', hu: 'Tépett kacsa pirítóson' },
        ['gluten', 'mustard'],
      ),
      dish(
        2890,
        { en: 'Tarte flambée', hu: 'Elzászi lepény' },
        ['gluten', 'milk'],
        {
          en: 'Thin and crisp, with onion, bacon and crème fraîche.',
          hu: 'Vékony, ropogós tészta hagymával, szalonnával és tejföllel.',
        },
      ),
    ]),
    category('Something sweet', 'Valami édes', [
      dish(
        1890,
        { en: 'Chocolate and hazelnut truffles', hu: 'Mogyorós csokitrüffel' },
        ['milk', 'nuts'],
        {
          en: 'Four pieces.',
          hu: 'Négy darab.',
        },
      ),
      dish(
        1990,
        {
          en: 'Late harvest wine, 0.05 l',
          hu: 'Késői szüretelésű bor, 0,05 l',
        },
        ['sulphites'],
      ),
    ]),
  ],
};
