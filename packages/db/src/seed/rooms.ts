import type { Room, RoomFeature, TableShape } from '@smartdine/contracts';
import type { SeedTable } from './build.js';

type Corner = [x: number, y: number];

const outline = (...corners: Corner[]) => corners.map(([x, y]) => ({ x, y }));

const feature = (
  kind: RoomFeature['kind'],
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): RoomFeature => ({ kind, from: { x: x1, y: y1 }, to: { x: x2, y: y2 } });

type TableRow = [
  seats: number,
  shape: TableShape,
  x: number,
  y: number,
  width: number,
  height: number,
  rotation?: number,
];

const numbered = (rows: TableRow[]): SeedTable[] =>
  rows.map(([seats, shape, x, y, width, height, rotation = 0], index) => ({
    label: String(index + 1),
    seats,
    shape,
    x,
    y,
    width,
    height,
    rotation,
  }));

interface Layout {
  room: Room;
  tables: SeedTable[];
}

/** An L with the bar at the bottom, the same room as in the design mockups. */
export const hearthRoom: Layout = {
  room: {
    outline: outline(
      [0, 0],
      [1400, 0],
      [1400, 900],
      [520, 900],
      [520, 640],
      [0, 640],
    ),
    features: [
      feature('window', 120, 0, 420, 0),
      feature('window', 540, 0, 840, 0),
      feature('window', 960, 0, 1260, 0),
      feature('window', 1400, 180, 1400, 480),
      feature('door', 1180, 900, 1300, 900),
      feature('kitchen', 0, 440, 340, 640),
      feature('bar', 520, 800, 900, 880),
      feature('plant', 1310, 20, 1380, 90),
      feature('plant', 1320, 540, 1390, 610),
      feature('plant', 20, 20, 90, 90),
    ],
  },
  tables: numbered([
    [2, 'square', 170, 150, 75, 75],
    [2, 'square', 370, 150, 75, 75],
    [4, 'round', 610, 165, 110, 110],
    [4, 'round', 850, 165, 110, 110],
    [2, 'round', 1070, 140, 80, 80],
    [4, 'rectangle', 1260, 330, 80, 140],
    [6, 'rectangle', 240, 340, 190, 85],
    [4, 'square', 560, 400, 95, 95, 45],
    [8, 'rectangle', 850, 400, 260, 95],
    [2, 'round', 1090, 320, 80, 80],
    [4, 'square', 460, 535, 90, 90],
    [6, 'round', 720, 620, 140, 140],
    [4, 'rectangle', 990, 620, 140, 80],
    [2, 'square', 1230, 620, 75, 75],
    [4, 'rectangle', 1040, 800, 140, 80],
  ]),
};

/** One long hall with big shared tables along the windows. */
export const longHall: Layout = {
  room: {
    outline: outline([0, 0], [1600, 0], [1600, 600], [0, 600]),
    features: [
      feature('window', 100, 0, 380, 0),
      feature('window', 480, 0, 760, 0),
      feature('window', 860, 0, 1140, 0),
      feature('window', 1240, 0, 1500, 0),
      feature('door', 0, 420, 0, 530),
      feature('kitchen', 1350, 380, 1600, 600),
      feature('bar', 700, 530, 1150, 600),
      feature('plant', 20, 20, 90, 90),
      feature('plant', 1200, 510, 1270, 580),
    ],
  },
  tables: numbered([
    [8, 'rectangle', 320, 150, 260, 90],
    [8, 'rectangle', 720, 150, 260, 90],
    [8, 'rectangle', 1120, 150, 260, 90],
    [2, 'square', 1440, 150, 75, 75],
    [2, 'square', 110, 300, 75, 75],
    [4, 'round', 250, 400, 100, 100],
    [4, 'round', 480, 400, 100, 100],
    [6, 'rectangle', 800, 370, 190, 85],
    [4, 'square', 1080, 370, 90, 90],
    [2, 'square', 1260, 340, 75, 75],
  ]),
};

/** Two wings around a kitchen, with the bar by the entrance. */
export const cornerRoom: Layout = {
  room: {
    outline: outline(
      [0, 0],
      [900, 0],
      [900, 350],
      [1250, 350],
      [1250, 950],
      [0, 950],
    ),
    features: [
      feature('window', 0, 120, 0, 400),
      feature('window', 0, 500, 0, 780),
      feature('window', 150, 950, 430, 950),
      feature('window', 760, 950, 1040, 950),
      feature('door', 1250, 780, 1250, 890),
      feature('kitchen', 600, 0, 900, 250),
      feature('bar', 1160, 400, 1250, 700),
      feature('plant', 30, 30, 110, 110),
      feature('plant', 500, 20, 570, 90),
      feature('plant', 30, 850, 110, 930),
    ],
  },
  tables: numbered([
    [2, 'square', 200, 130, 75, 75],
    [2, 'square', 390, 130, 75, 75],
    [4, 'rectangle', 150, 330, 80, 140],
    [6, 'round', 400, 370, 140, 140],
    [4, 'rectangle', 700, 400, 140, 80],
    [4, 'square', 1000, 480, 90, 90],
    [4, 'round', 150, 610, 110, 110],
    [8, 'rectangle', 480, 620, 260, 95],
    [4, 'square', 800, 610, 90, 90, 45],
    [2, 'round', 1030, 670, 80, 80],
    [4, 'square', 250, 820, 90, 90],
    [6, 'rectangle', 560, 820, 190, 85],
    [2, 'square', 820, 820, 75, 75],
    [2, 'square', 1010, 840, 75, 75],
  ]),
};

/** A small room with one slanted wall and the bar beside the kitchen. */
export const snugRoom: Layout = {
  room: {
    outline: outline([0, 0], [900, 0], [900, 700], [200, 700], [0, 500]),
    features: [
      feature('window', 80, 0, 300, 0),
      feature('window', 600, 0, 820, 0),
      feature('door', 0, 330, 0, 430),
      feature('bar', 800, 150, 900, 500),
      feature('kitchen', 620, 590, 900, 700),
      feature('plant', 20, 20, 90, 90),
      feature('plant', 530, 620, 600, 690),
    ],
  },
  tables: numbered([
    [2, 'round', 190, 140, 75, 75],
    [2, 'round', 390, 140, 75, 75],
    [2, 'round', 590, 140, 75, 75],
    [2, 'square', 700, 310, 75, 75],
    [4, 'square', 250, 330, 90, 90],
    [6, 'rectangle', 480, 330, 190, 85],
    [4, 'round', 320, 540, 110, 110],
    [4, 'square', 540, 490, 85, 85],
    [2, 'square', 680, 480, 75, 75],
  ]),
};

/** A bright, T-shaped room around a free-standing bar. */
export const gardenRoom: Layout = {
  room: {
    outline: outline(
      [0, 0],
      [1300, 0],
      [1300, 700],
      [850, 700],
      [850, 1000],
      [250, 1000],
      [250, 700],
      [0, 700],
    ),
    features: [
      feature('window', 0, 150, 0, 450),
      feature('window', 700, 0, 980, 0),
      feature('window', 1300, 150, 1300, 450),
      feature('window', 380, 1000, 720, 1000),
      feature('door', 1000, 700, 1120, 700),
      feature('kitchen', 300, 0, 620, 130),
      feature('bar', 560, 330, 760, 430),
      feature('plant', 20, 610, 90, 680),
      feature('plant', 270, 900, 350, 980),
      feature('plant', 755, 900, 835, 980),
    ],
  },
  tables: numbered([
    [4, 'round', 150, 130, 100, 100],
    [4, 'rectangle', 140, 350, 80, 140],
    [4, 'round', 200, 550, 100, 100],
    [6, 'rectangle', 390, 300, 85, 190],
    [2, 'square', 790, 130, 75, 75],
    [2, 'square', 960, 130, 75, 75],
    [4, 'round', 1150, 160, 110, 110],
    [6, 'rectangle', 1150, 400, 85, 190],
    [4, 'square', 930, 380, 95, 95],
    [4, 'square', 420, 560, 90, 90],
    [6, 'round', 660, 590, 140, 140],
    [2, 'round', 900, 590, 80, 80],
    [8, 'rectangle', 550, 830, 260, 95],
    [2, 'square', 1200, 600, 75, 75],
  ]),
};
