import {
  category,
  dish,
  hungary,
  open,
  type SeedRestaurant,
} from '../build.js';
import { photos } from '@smartdine/contracts';
import { snugRoom } from '../rooms.js';

export const kormosWok: SeedRestaurant = {
  ...hungary,
  ...snugRoom,
  slug: 'kormos-wok',
  name: 'Kormos Wok',
  city: 'szeged',
  cuisine: 'asian',
  priceLevel: 1,
  photo: photos.grilledChicken,
  summary: {
    en: 'A charcoal grill, two woks and a kitchen that stays open late on weekends.',
    hu: 'Faszenes grill, két wok és egy konyha, ami hétvégén éjfél után is nyitva van.',
  },
  description: {
    en: 'Everything here is cooked over high heat: chicken on the grill, noodles and vegetables in the wok. The flavors come from Thailand, Vietnam and Korea, and we mark nothing as mild that isn’t. On Friday and Saturday you can still eat after midnight.',
    hu: 'Itt minden nagy lángon készül: a csirke a grillen, a tészta és a zöldség a wokban. Thai, vietnámi és koreai ízekkel főzünk, és csak arra mondjuk, hogy nem csíp, ami tényleg nem csíp. Pénteken és szombaton éjfél után is ehetsz nálunk.',
  },
  address: 'Faszenes köz 1',
  postalCode: '6720',
  phone: '+36 62 055 104',
  latitude: 46.25069,
  longitude: 20.14495,
  depositPerGuest: null,
  openingHours: [
    ...open([1, 2, 3, 4], '11:00', '21:30'),
    ...open([5, 6], '11:00', '01:00'),
  ],
  closures: [],
  menu: [
    category('From the grill', 'Grillről', [
      dish(
        3290,
        { en: 'Lemongrass chicken', hu: 'Citromfüves csirke' },
        ['fish', 'gluten', 'soy'],
        {
          en: 'Marinated overnight and charred, with rice and pickled carrots.',
          hu: 'Egy éjszakán át pácolva, pirosra sütve, rizzsel és savanyított répával.',
        },
        { photo: photos.grilledChicken },
      ),
      dish(
        3690,
        { en: 'Korean beef with lettuce', hu: 'Koreai marha salátalevélben' },
        ['gluten', 'sesame', 'soy'],
        {
          en: 'Wrap it yourself, with rice and chili paste.',
          hu: 'Te csomagolod be, rizzsel és csilikrémmel.',
        },
      ),
      dish(
        2990,
        { en: 'Chicken satay', hu: 'Csirkeszaté' },
        ['fish', 'peanuts', 'soy', 'gluten'],
        {
          en: 'Four skewers with peanut sauce.',
          hu: 'Négy nyárs mogyorószósszal.',
        },
      ),
    ]),
    category('From the wok', 'Wokból', [
      dish(
        2990,
        { en: 'Pad thai with prawns', hu: 'Garnélás pad thai' },
        ['crustaceans', 'eggs', 'fish', 'peanuts'],
        {
          en: 'Rice noodles, tamarind, bean sprouts and lime.',
          hu: 'Rizstészta, tamarind, babcsíra és lime.',
        },
      ),
      dish(
        2690,
        { en: 'Thai basil pork', hu: 'Thai bazsalikomos sertés' },
        ['eggs', 'fish', 'gluten', 'molluscs', 'soy'],
        {
          en: 'Hot, with rice and a fried egg.',
          hu: 'Csípős, rizzsel és tükörtojással.',
        },
      ),
      dish(
        2490,
        {
          en: 'Vegetables with ginger and tofu',
          hu: 'Gyömbéres zöldségek tofuval',
        },
        ['gluten', 'soy'],
        {
          hu: 'Azzal a zöldséggel, ami aznap friss. Vegán, és nem csíp.',
        },
      ),
      dish(2790, { en: 'Kimchi fried rice', hu: 'Kimcsis pirított rizs' }, [
        'eggs',
        'fish',
        'sesame',
        'soy',
        'gluten',
      ]),
    ]),
    category('Soups and small things', 'Levesek és apróságok', [
      dish(2590, { en: 'Chicken pho', hu: 'Csirkés pho' }, ['fish'], {
        en: 'Rice noodles, fresh herbs and lime.',
        hu: 'Rizstészta, friss zöldfűszerek és lime.',
      }),
      dish(
        2390,
        { en: 'Tom yum with prawns', hu: 'Garnélás tom yum' },
        ['crustaceans', 'fish'],
        null,
        { isAvailable: false },
      ),
      dish(
        1690,
        { en: 'Summer rolls', hu: 'Nyári tekercs' },
        ['peanuts', 'soy', 'gluten'],
        {
          en: 'Two cold rice paper rolls with vegetables and peanut dip.',
          hu: 'Két hideg rizspapírtekercs zöldségekkel és mogyorós mártogatóssal.',
        },
      ),
      dish(1190, { en: 'Homemade kimchi', hu: 'Házi kimcsi' }, ['fish']),
    ]),
    category('Drinks', 'Italok', [
      dish(1090, { en: 'Lime and mint soda', hu: 'Lime-os, mentás szóda' }, []),
      dish(1290, { en: 'Thai iced tea', hu: 'Thai jeges tea' }, ['milk']),
      dish(1190, { en: 'Rice lager, 0.33 l', hu: 'Rizses lager, 0,33 l' }, [
        'gluten',
      ]),
    ]),
  ],
};
