import type { SeedRestaurant } from './build.js';
import { felhomaly } from './restaurants/felhomaly.js';
import { fustosKanal } from './restaurants/fustos-kanal.js';
import { harmadikDugo } from './restaurants/harmadik-dugo.js';
import { hatPalcika } from './restaurants/hat-palcika.js';
import { kajlaVilla } from './restaurants/kajla-villa.js';
import { kilencEvezo } from './restaurants/kilenc-evezo.js';
import { kleineGabel } from './restaurants/kleine-gabel.js';
import { kormosWok } from './restaurants/kormos-wok.js';
import { krummeTasse } from './restaurants/krumme-tasse.js';
import { nebelkranich } from './restaurants/nebelkranich.js';
import { nonnaBerta } from './restaurants/nonna-berta.js';
import { pettirosso } from './restaurants/pettirosso.js';
import { rozsdasBogracs } from './restaurants/rozsdas-bogracs.js';
import { setater9 } from './restaurants/setater-9.js';
import { teglagyar } from './restaurants/teglagyar.js';

export const seedRestaurants: SeedRestaurant[] = [
  fustosKanal,
  nonnaBerta,
  hatPalcika,
  kajlaVilla,
  harmadikDugo,
  setater9,
  teglagyar,
  rozsdasBogracs,
  kormosWok,
  kilencEvezo,
  pettirosso,
  felhomaly,
  kleineGabel,
  krummeTasse,
  nebelkranich,
];
