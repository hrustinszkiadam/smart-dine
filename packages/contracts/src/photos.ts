import type { Locale } from './locale.js';
import type { Photo } from './restaurant.js';

const photo = (file: string, alt: Record<Locale, string>): Photo => ({
  src: `/photos/${file}.jpg`,
  alt,
});

export const photos = {
  bareBulbs: photo('room-with-bare-bulbs', {
    en: 'Bare light bulbs hanging in front of a dark wall with a framed chalkboard',
    hu: 'Csupasz villanykörték lógnak egy sötét fal előtt, mögöttük keretezett krétatábla',
  }),
  brickRoom: photo('brick-dining-room', {
    en: 'A tall brick dining room full of guests, with large glass lamps',
    hu: 'Magas, téglafalú étterem tele vendégekkel, nagy üveglámpákkal',
  }),
  chandelier: photo('dining-room-with-chandelier', {
    en: 'A red lounge with leather armchairs and a bar under a large chandelier',
    hu: 'Vörös falú terem bőrfotelekkel és bárpulttal, nagy csillár alatt',
  }),
  coffee: photo('coffee-from-above', {
    en: 'Five cups of coffee on a wooden table, seen from above',
    hu: 'Öt csésze kávé egy faasztalon, felülről',
  }),
  dumplings: photo('dumplings', {
    en: 'Three dumplings with black sesame in a wooden bowl, with chopsticks',
    hu: 'Három gombóc fekete szezámmal egy fatálban, rajta evőpálcika',
  }),
  flowers: photo('table-with-flowers', {
    en: 'A laid table with a linen cloth, wine glasses and a tall vase of dahlias',
    hu: 'Megterített asztal vászonterítővel, borospoharakkal és egy magas váza dáliával',
  }),
  gnocchi: photo('gnocchi-with-herbs', {
    en: 'Gnocchi with rocket and sliced almonds, with mint and lemon beside the plate',
    hu: 'Gnocchi rukkolával és szeletelt mandulával, a tányér mellett menta és citrom',
  }),
  grilledChicken: photo('grilled-chicken', {
    en: 'Hands holding a plate of charred chicken next to a grill',
    hu: 'Pirosra sült csirke a szakács kezében tartott tányéron, a grill mellett',
  }),
  macaroni: photo('bean-skillet', {
    en: 'Macaroni with herbs in a small cast-iron pan on a wooden table',
    hu: 'Zöldfűszeres makaróni kis öntöttvas serpenyőben, faasztalon',
  }),
  mushroomPasta: photo('mushroom-pasta', {
    en: 'Wide ribbon pasta with mushrooms and spinach',
    hu: 'Széles metélt gombával és spenóttal',
  }),
  pestoPasta: photo('pesto-pasta', {
    en: 'Bow-tie pasta with pesto, cherry tomatoes and salad leaves',
    hu: 'Masnitészta pestóval, koktélparadicsommal és salátalevelekkel',
  }),
  pizza: photo('pizza-with-rocket', {
    en: 'Pizza with rocket and shaved cheese next to a lemon',
    hu: 'Rukkolás pizza sajtforgáccsal, mellette citrom',
  }),
  raguPasta: photo('pasta-and-red-wine', {
    en: 'Pasta with meat sauce and bread, next to a glass of red wine',
    hu: 'Húsos ragus tészta kenyérrel, mellette egy pohár vörösbor',
  }),
  steak: photo('steak-with-rosemary', {
    en: 'Steak with rosemary, a soft egg and diced tomatoes on a white plate',
    hu: 'Rozmaringos marhahús lágy tojással és kockázott paradicsommal, fehér tányéron',
  }),
  tagliatelle: photo('tagliatelle', {
    en: 'Tagliatelle with a little meat sauce in a deep white plate',
    hu: 'Tagliatelle kevés húsos raguval, mély fehér tányérban',
  }),
  terrace: photo('terrace-from-above', {
    en: 'A wooden terrace by the water with round tables, seen from above',
    hu: 'Vízparti faterasz kerek asztalokkal, felülről',
  }),
  wineGlasses: photo('wine-glasses', {
    en: 'A row of tulip-shaped glasses with a little amber wine in each',
    hu: 'Tulipán alakú poharak sorban, mindegyikben egy kevés borostyánszínű bor',
  }),
};

/** What an owner can choose for a dish. */
export const dishPhotos: Photo[] = [
  photos.coffee,
  photos.dumplings,
  photos.gnocchi,
  photos.grilledChicken,
  photos.macaroni,
  photos.mushroomPasta,
  photos.pestoPasta,
  photos.pizza,
  photos.raguPasta,
  photos.steak,
  photos.tagliatelle,
  photos.wineGlasses,
];
