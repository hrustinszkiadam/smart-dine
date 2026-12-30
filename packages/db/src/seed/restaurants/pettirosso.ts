import {
  category,
  dish,
  hungary,
  open,
  type SeedRestaurant,
} from '../build.js';
import { photos } from '@smartdine/contracts';
import { cornerRoom } from '../rooms.js';

export const pettirosso: SeedRestaurant = {
  ...hungary,
  ...cornerRoom,
  slug: 'trattoria-pettirosso',
  name: 'Trattoria Pettirosso',
  city: 'gyor',
  cuisine: 'italian',
  priceLevel: 2,
  photo: photos.tagliatelle,
  summary: {
    en: 'Tagliatelle, risotto and roasts from northern Italy, with a proper lunch break.',
    hu: 'Tagliatelle, rizottó és sültek Észak-Olaszországból, kényelmes ebédidővel.',
  },
  description: {
    en: 'Pettirosso is Italian for robin, a small bird that stays for the winter. The cooking suits it: butter rather than oil, slow meat sauces, polenta and mushrooms. Risotto takes twenty minutes, so order it first and then look at the wine.',
    hu: 'A pettirosso olaszul vörösbegyet jelent, vagyis azt a kis madarat, amelyik télen is itt marad. A konyhánk is ilyen: olaj helyett vaj, lassan főtt húsos szószok, polenta és gomba. A rizottó húsz perc, úgyhogy azt rendeld meg először, és utána válassz bort.',
  },
  address: 'Bazsalikom köz 5',
  postalCode: '9022',
  phone: '+36 96 055 102',
  latitude: 47.6842,
  longitude: 17.63864,
  depositPerGuest: null,
  openingHours: [
    ...open([2, 3, 4, 5], '11:30', '14:30'),
    ...open([2, 3, 4, 5], '17:30', '22:00'),
    ...open([6], '12:00', '22:30'),
    ...open([7], '12:00', '16:00'),
  ],
  closures: [
    {
      date: '2027-08-20',
      reason: { en: 'National holiday', hu: 'Nemzeti ünnep' },
    },
  ],
  menu: [
    category('Antipasti', 'Előételek', [
      dish(3690, { en: 'Beef carpaccio', hu: 'Marhacarpaccio' }, ['milk'], {
        en: 'With lemon, olive oil and parmesan.',
        hu: 'Citrommal, olívaolajjal és parmezánnal.',
      }),
      dish(
        2890,
        {
          en: 'Grilled polenta with mushrooms',
          hu: 'Grillezett polenta gombával',
        },
        ['milk'],
        {
          en: 'Topped with melted taleggio.',
          hu: 'Olvasztott taleggióval.',
        },
      ),
      dish(2490, { en: 'Minestrone', hu: 'Minestrone' }, ['celery']),
    ]),
    category('Pasta and risotto', 'Tészta és rizottó', [
      dish(
        4490,
        { en: 'Tagliatelle with beef ragù', hu: 'Tagliatelle marharaguval' },
        ['celery', 'eggs', 'gluten', 'milk', 'sulphites'],
        {
          en: 'Hand-cut beef, not minced, with just enough sauce.',
          hu: 'Kézzel aprított, nem darált marhahússal, épp annyi szósszal, amennyi kell.',
        },
        { photo: photos.tagliatelle },
      ),
      dish(
        3990,
        { en: 'Fusilli bolognese', hu: 'Bolognai fusilli' },
        ['celery', 'gluten', 'milk', 'sulphites'],
        {
          en: 'A big plate with bread and basil.',
          hu: 'Nagy tányérral, kenyérrel és bazsalikommal.',
        },
        { photo: photos.raguPasta },
      ),
      dish(
        4590,
        { en: 'Saffron risotto', hu: 'Sáfrányos rizottó' },
        ['celery', 'milk', 'sulphites'],
        {
          hu: 'Milánói módra, csontvelővel. Ha nem eszel húst, szólj, és anélkül készítjük.',
        },
      ),
      dish(
        4390,
        { en: 'Pumpkin gnocchi', hu: 'Sütőtökös gnocchi' },
        ['eggs', 'gluten', 'milk'],
        {
          en: 'With brown butter and smoked ricotta.',
          hu: 'Barnított vajjal és füstölt ricottával.',
        },
        { isAvailable: false },
      ),
    ]),
    category('Main courses', 'Főételek', [
      dish(
        6990,
        { en: 'Osso buco', hu: 'Osso buco' },
        ['celery', 'gluten', 'sulphites'],
        {
          en: 'Braised veal shank with lemon, garlic and parsley.',
          hu: 'Párolt borjúlábszár citrommal, fokhagymával és petrezselyemmel.',
        },
      ),
      dish(
        5490,
        { en: 'Chicken saltimbocca', hu: 'Csirkesaltimbocca' },
        ['gluten', 'milk', 'sulphites'],
        {
          en: 'With prosciutto and sage.',
          hu: 'Prosciuttóval és zsályával.',
        },
      ),
    ]),
    category('Desserts', 'Desszertek', [
      dish(2290, { en: 'Hazelnut semifreddo', hu: 'Mogyorós semifreddo' }, [
        'eggs',
        'milk',
        'nuts',
      ]),
      dish(2090, { en: 'Affogato', hu: 'Affogato' }, ['eggs', 'milk'], {
        en: 'Vanilla ice cream with a hot espresso poured over it.',
        hu: 'Vaníliafagylalt, forró eszpresszóval leöntve.',
      }),
    ]),
    category('Drinks', 'Italok', [
      dish(1690, { en: 'Barbera, 0.15 l', hu: 'Barbera, 0,15 l' }, [
        'sulphites',
      ]),
      dish(2690, { en: 'Aperol spritz', hu: 'Aperol spritz' }, ['sulphites']),
      dish(890, { en: 'Espresso', hu: 'Eszpresszó' }, []),
    ]),
  ],
};
