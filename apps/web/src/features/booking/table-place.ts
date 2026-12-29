import type { FloorTable, Room, RoomFeature } from '@smartdine/contracts';

export type TablePlace = 'window' | 'bar' | 'door' | 'kitchen' | 'middle';

// Centimeters from the table's center; the order decides between two near things
const reaches: [Exclude<TablePlace, 'middle'>, number][] = [
  ['window', 200],
  ['bar', 200],
  ['door', 220],
  ['kitchen', 220],
];

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

function distanceTo(table: FloorTable, { kind, from, to }: RoomFeature) {
  // A bar or a kitchen is a block, a window or a door a line along a wall
  const isBlock = kind === 'bar' || kind === 'kitchen';
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const along = clamp(
    ((table.x - from.x) * dx + (table.y - from.y) * dy) / (dx * dx + dy * dy),
  );
  const nearest = isBlock
    ? {
        x: from.x + clamp((table.x - from.x) / dx) * dx,
        y: from.y + clamp((table.y - from.y) / dy) * dy,
      }
    : { x: from.x + along * dx, y: from.y + along * dy };
  return Math.hypot(table.x - nearest.x, table.y - nearest.y);
}

export function tablePlace(table: FloorTable, room: Room): TablePlace {
  const found = reaches.find(([kind, reach]) =>
    room.features.some(
      (feature) => feature.kind === kind && distanceTo(table, feature) <= reach,
    ),
  );
  return found?.[0] ?? 'middle';
}
