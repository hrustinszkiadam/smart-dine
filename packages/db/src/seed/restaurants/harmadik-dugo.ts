import {
  category,
  dish,
  hungary,
  open,
  type SeedRestaurant,
} from '../build.js';
import { photos } from '@smartdine/contracts';
import { snugRoom } from '../rooms.js';

export const harmadikDugo: SeedRestaurant = {
  ...hungary,
  ...snugRoom,
  slug: 'harmadik-dugo',
  name: 'Harmadik Dugó',
  city: 'budapest',
  cuisine: 'wine-bar',
  priceLevel: 2,
  photo: photos.wineGlasses,
  summary: {
    en: 'Hungarian wine from small cellars, open late, with food made for sharing.',
    hu: 'Kis pincék magyar borai késő estig, hozzá falatok, amiken jó osztozni.',
  },
  description: {
    en: 'A small room with nine tables and a bar. We open three new bottles every evening and pour them until they run out, next to the wines on the menu. If you are not sure what you like, start with a tasting of three.',
    hu: 'Kis hely, kilenc asztallal és egy pulttal. Az étlapon szereplő borok mellett minden este kinyitunk három új palackot, és addig töltjük, amíg el nem fogy. Ha nem tudod, mit szeretsz, kezdd a háromtételes kóstolóval.',
  },
  address: 'Parafadugó köz 3',
  postalCode: '1053',
  phone: '+36 1 055 0105',
  latitude: 47.49207,
  longitude: 19.05954,
  depositPerGuest: null,
  openingHours: [
    ...open([2, 3, 4], '17:00', '00:00'),
    ...open([5, 6], '17:00', '02:00'),
  ],
  closures: [],
  menu: [
    category('White and rosé, 0.1 l', 'Fehér és rozé, 0,1 l', [
      dish(
        1490,
        { en: 'Dry Furmint, Tokaj', hu: 'Száraz furmint, Tokaj' },
        ['sulphites'],
        {
          en: 'Pear, salt and a long finish.',
          hu: 'Körte, sósság, hosszú lecsengés.',
        },
      ),
      dish(
        1290,
        { en: 'Olaszrizling, Balaton', hu: 'Olaszrizling, Balaton' },
        ['sulphites'],
        {
          en: 'Light, with a hint of almond.',
          hu: 'Könnyű, egy kis mandulával a végén.',
        },
      ),
      dish(
        1690,
        { en: 'Juhfark, Somló', hu: 'Juhfark, Somló' },
        ['sulphites'],
        {
          hu: 'Vulkanikus talajról: füstös és feszes, jól megy a sajtokhoz.',
        },
        { isAvailable: false },
      ),
      dish(
        1190,
        { en: 'Kékfrankos rosé, Sopron', hu: 'Kékfrankos rozé, Sopron' },
        ['sulphites'],
      ),
    ]),
    category('Red and sweet, 0.1 l', 'Vörös és édes, 0,1 l', [
      dish(1590, { en: 'Bikavér, Eger', hu: 'Bikavér, Eger' }, ['sulphites'], {
        en: 'A blend based on Kékfrankos, aged in oak.',
        hu: 'Kékfrankos alapú házasítás, fahordóban érlelve.',
      }),
      dish(
        1990,
        { en: 'Cabernet Franc, Villány', hu: 'Cabernet franc, Villány' },
        ['sulphites'],
        {
          en: 'Dark and full, for the second half of the evening.',
          hu: 'Sötét és testes, inkább az este második felére.',
        },
      ),
      dish(
        2990,
        { en: 'Aszú, Tokaj, 0.05 l', hu: 'Aszú, Tokaj, 0,05 l' },
        ['sulphites'],
        {
          en: 'Honey and apricot, with enough acidity to stay fresh.',
          hu: 'Méz és sárgabarack, élénk savakkal.',
        },
      ),
      dish(
        3900,
        { en: 'Tasting of three', hu: 'Háromtételes kóstoló' },
        ['sulphites'],
        {
          en: 'Three half glasses chosen with you at the bar.',
          hu: 'Három fél pohár, a pultnál együtt választjuk ki.',
        },
      ),
    ]),
    category('To share', 'Megosztani', [
      dish(
        4290,
        { en: 'Hungarian cheese board', hu: 'Magyar sajttál' },
        ['gluten', 'milk', 'nuts'],
        {
          en: 'Four cheeses, walnuts, quince paste and bread.',
          hu: 'Négyféle sajt, dió, birsalmasajt és kenyér.',
        },
      ),
      dish(
        4490,
        { en: 'Mangalica ham and sausage', hu: 'Mangalicasonka és kolbász' },
        ['gluten', 'mustard'],
        {
          en: 'Sliced to order, with pickled peppers.',
          hu: 'Rendelésre szeletelve, csípős paprikával.',
        },
      ),
      dish(
        2690,
        {
          en: 'Duck liver pâté on brioche',
          hu: 'Kacsamájpástétom briósra kenve',
        },
        ['eggs', 'gluten', 'milk', 'sulphites'],
      ),
      dish(1890, { en: 'Marinated olives', hu: 'Marinált olívabogyó' }, []),
    ]),
    category('Warm plates', 'Meleg falatok', [
      dish(
        2990,
        {
          en: 'Toasted sandwich with smoked cheese',
          hu: 'Melegszendvics füstölt sajttal',
        },
        ['gluten', 'milk', 'mustard'],
        {
          en: 'With onion jam and mustard.',
          hu: 'Hagymalekvárral és mustárral.',
        },
      ),
      dish(
        3490,
        { en: 'Baked camembert', hu: 'Sült camembert' },
        ['gluten', 'milk', 'nuts'],
        {
          en: 'With honey, walnuts and bread for dipping.',
          hu: 'Mézzel, dióval és kenyérrel, amit belemárthatsz.',
        },
      ),
    ]),
  ],
};
