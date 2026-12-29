import type {
  FloorTable,
  Room,
  RoomFeature,
  TableShape,
  TableStatus,
} from '@smartdine/contracts';

const feature = (
  kind: RoomFeature['kind'],
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): RoomFeature => ({ kind, from: { x: x1, y: y1 }, to: { x: x2, y: y2 } });

export const demoRoom: Room = {
  outline: [
    { x: 0, y: 0 },
    { x: 1400, y: 0 },
    { x: 1400, y: 580 },
    { x: 980, y: 580 },
    { x: 980, y: 900 },
    { x: 0, y: 900 },
  ],
  features: [
    feature('window', 110, 0, 390, 0),
    feature('window', 500, 0, 780, 0),
    feature('window', 0, 110, 0, 390),
    feature('window', 0, 500, 0, 780),
    feature('door', 480, 900, 590, 900),
    feature('kitchen', 1060, 11, 1389, 210),
    feature('bar', 1270, 270, 1365, 540),
    feature('plant', 905, 25, 995, 115),
    feature('plant', 20, 800, 110, 890),
    feature('plant', 875, 795, 965, 885),
  ],
};

type Row = [
  seats: number,
  shape: TableShape,
  x: number,
  y: number,
  width: number,
  height: number,
  rotation: number,
  status: TableStatus,
];

const rows: Row[] = [
  [2, 'square', 140, 170, 80, 80, 0, 'free'],
  [2, 'square', 140, 370, 80, 80, 0, 'reserved'],
  [4, 'round', 330, 170, 100, 100, 45, 'seated'],
  [4, 'round', 560, 170, 100, 100, 45, 'free'],
  [4, 'square', 800, 170, 90, 90, 0, 'paying'],
  [6, 'rectangle', 380, 430, 200, 90, 0, 'seated'],
  [8, 'rectangle', 720, 430, 260, 100, 0, 'reserved'],
  [2, 'round', 1100, 340, 80, 80, 90, 'unavailable'],
  [2, 'round', 1100, 480, 80, 80, 90, 'free'],
  [4, 'square', 140, 670, 85, 85, 0, 'unavailable'],
  [6, 'round', 340, 670, 130, 130, 0, 'free'],
  [4, 'square', 590, 670, 90, 90, 45, 'free'],
  [4, 'rectangle', 820, 670, 150, 85, 90, 'seated'],
  [2, 'square', 940, 270, 75, 75, 45, 'free'],
];

export const demoTables: { table: FloorTable; status: TableStatus }[] =
  rows.map(([seats, shape, x, y, width, height, rotation, status], index) => ({
    table: {
      id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      label: String(index + 1),
      seats,
      shape,
      x,
      y,
      width,
      height,
      rotation,
    },
    status,
  }));
