import {
  category,
  dish,
  hungary,
  open,
  type SeedRestaurant,
} from '../build.js';
import { photos } from '@smartdine/contracts';
import { cornerRoom } from '../rooms.js';

export const nonnaBerta: SeedRestaurant = {
  ...hungary,
  ...cornerRoom,
  slug: 'nonna-berta',
  name: 'Nonna Berta',
  city: 'budapest',
  cuisine: 'italian',
  priceLevel: 2,
  photo: photos.mushroomPasta,
  summary: {
    en: 'Eleven kinds of pasta, rolled every morning.',
    hu: 'Tizenegyféle tészta, minden reggel frissen nyújtva.',
  },
  description: {
    en: 'We make eleven shapes of pasta by hand and cook six of them on any given day. The sauces are simple: butter and sage, a slow ragù, whatever mushrooms the market has. Come before one if you want a table by the window at lunch.',
    hu: 'Tizenegyféle tésztát készítünk kézzel, ebből egy nap hatot főzünk ki. A szószok egyszerűek: vaj és zsálya, lassan főtt ragu, vagy épp az a gomba, amit a piacon találunk. Ha ebédnél ablak mellé ülnél, gyere egy óra előtt.',
  },
  address: 'Tésztagyúró utca 11',
  postalCode: '1137',
  phone: '+36 1 055 0102',
  latitude: 47.51858,
  longitude: 19.05085,
  depositPerGuest: null,
  openingHours: [
    ...open([1, 2, 3, 4, 5], '12:00', '15:00'),
    ...open([1, 2, 3, 4, 5], '18:00', '23:00'),
    ...open([6, 7], '12:00', '23:00'),
  ],
  closures: [
    {
      date: '2027-08-20',
      reason: { en: 'National holiday', hu: 'Nemzeti ünnep' },
    },
  ],
  menu: [
    category('Antipasti', 'Előételek', [
      dish(
        2790,
        { en: 'Tomato bruschetta', hu: 'Paradicsomos bruschetta' },
        ['gluten'],
        {
          en: 'Grilled bread, garlic, tomatoes and basil.',
          hu: 'Grillezett kenyér, fokhagyma, paradicsom és bazsalikom.',
        },
      ),
      dish(
        3890,
        { en: 'Vitello tonnato', hu: 'Vitello tonnato' },
        ['celery', 'eggs', 'fish', 'mustard'],
        {
          en: 'Cold sliced veal under a tuna and caper sauce.',
          hu: 'Hideg borjúszeletek tonhalas, kapribogyós szósszal.',
        },
      ),
      dish(
        3490,
        { en: 'Burrata with roasted peppers', hu: 'Burrata sült paprikával' },
        ['milk'],
        null,
        { isAvailable: false },
      ),
    ]),
    category('Fresh pasta', 'Friss tészták', [
      dish(
        4690,
        {
          en: 'Pappardelle with mushrooms and spinach',
          hu: 'Pappardelle gombával és spenóttal',
        },
        ['eggs', 'gluten', 'milk'],
        {
          en: 'Brown mushrooms, butter, spinach and parmesan.',
          hu: 'Barna csiperke, vaj, spenót és parmezán.',
        },
        { photo: photos.mushroomPasta },
      ),
      dish(
        4890,
        { en: 'Tagliatelle al ragù', hu: 'Tagliatelle bolognai raguval' },
        ['celery', 'eggs', 'gluten', 'milk', 'sulphites'],
        {
          en: 'Beef and pork, cooked for four hours with a little wine.',
          hu: 'Marha- és sertéshús, négy órán át főzve, kevés borral.',
        },
      ),
      dish(
        4290,
        { en: 'Cacio e pepe', hu: 'Cacio e pepe' },
        ['eggs', 'gluten', 'milk'],
        {
          en: 'Tonnarelli, pecorino and a lot of black pepper.',
          hu: 'Tonnarelli, pecorino és rengeteg fekete bors.',
        },
      ),
      dish(
        4990,
        {
          en: 'Ricotta ravioli, sage butter',
          hu: 'Ricottás ravioli zsályás vajjal',
        },
        ['eggs', 'gluten', 'milk'],
        {
          en: 'Filled with ricotta, spinach and lemon zest.',
          hu: 'Ricottával, spenóttal és citromhéjjal töltve.',
        },
      ),
      dish(
        5490,
        { en: 'Linguine with clams', hu: 'Linguine vénuszkagylóval' },
        ['eggs', 'gluten', 'molluscs', 'sulphites'],
        {
          hu: 'Fehérborral, fokhagymával és petrezselyemmel. Sajtot nem teszünk rá, de ha kérsz, adunk.',
        },
      ),
      dish(
        4390,
        { en: 'Orecchiette with broccoli', hu: 'Orecchiette brokkolival' },
        ['fish', 'gluten'],
        {
          en: 'With anchovies, chili and toasted breadcrumbs.',
          hu: 'Szardellával, csilivel és pirított morzsával.',
        },
      ),
    ]),
    category('Dolci', 'Desszertek', [
      dish(
        2390,
        { en: 'Tiramisu', hu: 'Tiramisu' },
        ['eggs', 'gluten', 'milk'],
        {
          en: 'Made without alcohol, so children can have it too.',
          hu: 'Alkohol nélkül készül, így a gyerekek is ehetnek belőle.',
        },
      ),
      dish(
        2190,
        { en: 'Panna cotta with sour cherries', hu: 'Panna cotta meggyel' },
        ['milk'],
      ),
    ]),
    category('Drinks', 'Italok', [
      dish(990, { en: 'Espresso', hu: 'Eszpresszó' }, []),
      dish(1690, { en: 'Blood orange soda', hu: 'Vérnarancsos szóda' }, []),
      dish(
        1790,
        { en: 'Montepulciano, 0.15 l', hu: 'Montepulciano, 0,15 l' },
        ['sulphites'],
        {
          en: 'The house red, soft and dark.',
          hu: 'A ház vörösbora, lágy és sötét.',
        },
      ),
    ]),
  ],
};
