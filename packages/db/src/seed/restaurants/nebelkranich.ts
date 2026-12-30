import {
  austria,
  category,
  dish,
  open,
  type SeedRestaurant,
} from '../build.js';
import { photos } from '@smartdine/contracts';
import { longHall } from '../rooms.js';

export const nebelkranich: SeedRestaurant = {
  ...austria,
  ...longHall,
  slug: 'nebelkranich',
  name: 'Nebelkranich',
  city: 'vienna',
  cuisine: 'asian',
  priceLevel: 3,
  photo: photos.flowers,
  summary: {
    en: 'Japanese-inspired cooking at carefully laid tables, with fresh flowers and plenty of time.',
    hu: 'Japán ihletésű konyha szépen terített asztalokkal, friss virággal és sok idővel.',
  },
  description: {
    en: 'We combine Japanese technique with what grows and swims in Austria: char, pumpkin, mushrooms and good beef. You can order single dishes or let the kitchen choose five courses for you. The long tables are laid for groups of up to eight.',
    hu: 'Japán technikával főzünk abból, ami Ausztriában terem és úszik: szaiblingból, tökből, gombából és jó marhahúsból. Választhatsz külön fogásokat, vagy a konyhára bízhatsz egy ötfogásos vacsorát. A hosszú asztaloknál nyolcan is elfértek.',
  },
  address: 'Nebelkranichgasse 3',
  postalCode: '1040',
  phone: '+43 1 055 0103',
  latitude: 48.19936,
  longitude: 16.3708,
  depositPerGuest: 25,
  openingHours: [
    ...open([2, 3, 4, 5], '11:30', '14:30'),
    ...open([2, 3, 4, 5], '17:30', '22:30'),
    ...open([6], '17:30', '23:30'),
  ],
  closures: [
    { date: '2027-07-20', reason: { en: 'Summer break', hu: 'Nyári szünet' } },
    { date: '2027-07-21', reason: { en: 'Summer break', hu: 'Nyári szünet' } },
  ],
  menu: [
    category('Starters', 'Előételek', [
      dish(
        17.5,
        { en: 'Char sashimi, ponzu', hu: 'Szaiblingszasimi ponzuval' },
        ['fish', 'gluten', 'soy'],
        {
          en: 'With grated radish and shiso.',
          hu: 'Reszelt retekkel és siszóval.',
        },
      ),
      dish(
        12.9,
        { en: 'Miso soup with mushrooms', hu: 'Miszoleves gombával' },
        ['fish', 'soy'],
        {
          en: 'King oyster mushrooms, tofu and spring onion.',
          hu: 'Ördögszekér laskagomba, tofu és újhagyma.',
        },
      ),
      dish(
        14.5,
        { en: 'Pumpkin tempura', hu: 'Sütőtök tempura' },
        ['gluten', 'soy'],
        {
          en: 'Thin slices with a light dipping sauce made from seaweed.',
          hu: 'Vékony szeletek könnyű, algából készült mártogatóssal.',
        },
      ),
      dish(15.9, { en: 'Beef gyoza', hu: 'Marhahúsos gyoza' }, [
        'gluten',
        'sesame',
        'soy',
      ]),
    ]),
    category('Main courses', 'Főételek', [
      dish(
        32,
        { en: 'Miso-glazed cod', hu: 'Miszóval mázolt tőkehal' },
        ['fish', 'soy', 'sulphites'],
        {
          en: 'Marinated for two days, with pickled ginger.',
          hu: 'Két napig pácolva, savanyított gyömbérrel.',
        },
      ),
      dish(
        38,
        {
          en: 'Grilled beef, wasabi and leeks',
          hu: 'Grillezett marha vaszabival és póréval',
        },
        ['gluten', 'milk', 'mustard', 'soy'],
        {
          en: 'Sirloin cooked over charcoal, sliced thinly.',
          hu: 'Faszén felett sült hátszín, vékonyra szeletelve.',
        },
      ),
      dish(
        26,
        { en: 'Aubergine with sweet miso', hu: 'Padlizsán édes miszóval' },
        ['sesame', 'soy'],
        {
          en: 'Soft in the middle, caramelized on top. Vegan.',
          hu: 'Belül krémes, a tetején karamellizált. Vegán.',
        },
      ),
      dish(
        29,
        { en: 'Duck with soba noodles', hu: 'Kacsa szobatésztával' },
        ['fish', 'gluten', 'soy'],
        {
          en: 'Buckwheat noodles in a clear, smoky broth.',
        },
        { isAvailable: false },
      ),
      dish(
        79,
        {
          en: 'Five courses, chosen by the kitchen',
          hu: 'Öt fogás a konyha választása szerint',
        },
        ['crustaceans', 'eggs', 'fish', 'gluten', 'milk', 'sesame', 'soy'],
        {
          en: 'For the whole table. Tell us about allergies when you book.',
          hu: 'Csak az egész asztalnak. Ha allergiás vagy valamire, írd meg a foglalásnál.',
        },
      ),
    ]),
    category('Desserts', 'Desszertek', [
      dish(12.5, { en: 'Matcha tart', hu: 'Matchás tart' }, [
        'eggs',
        'gluten',
        'milk',
      ]),
      dish(
        11,
        { en: 'Black sesame ice cream', hu: 'Fekete szezámos fagylalt' },
        ['eggs', 'milk', 'sesame'],
        {
          en: 'With poached pear.',
          hu: 'Párolt körtével.',
        },
      ),
    ]),
    category('Drinks', 'Italok', [
      dish(9.5, { en: 'Junmai sake, 0.1 l', hu: 'Junmai szaké, 0,1 l' }, [], {
        en: 'Dry, served cool.',
        hu: 'Száraz, hidegen adjuk.',
      }),
      dish(6.5, { en: 'Sencha, pot', hu: 'Sencha, kanna' }, []),
      dish(8.9, { en: 'Plum wine, 0.1 l', hu: 'Szilvabor, 0,1 l' }, [
        'sulphites',
      ]),
      dish(5.9, { en: 'Yuzu soda', hu: 'Juzus szóda' }, []),
    ]),
  ],
};
