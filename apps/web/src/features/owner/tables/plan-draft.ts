import {
  type FloorPlanChange,
  type FloorTable,
  isInsideRoom,
  type Room,
  type TableShape,
} from '@smartdine/contracts';
import { boundsOf, type Point } from '@/features/floor-plan/geometry';

/** Tables snap to this grid, in centimeters. */
export const grid = 10;
const snap = (value: number) => Math.round(value / grid) * grid;

/** Stays where it is when the new place would be outside the room. */
export function placeTable(
  room: Room,
  table: FloorTable,
  { x, y }: Point,
): FloorTable {
  const place = { x: snap(x), y: snap(y) };
  return isInsideRoom(room, place) ? { ...table, ...place } : table;
}

/** Only a rectangular table has two different sides. */
export function reshape(table: FloorTable, shape: TableShape): FloorTable {
  if (shape === table.shape) return table;
  return shape === 'rectangle'
    ? { ...table, shape, width: table.width + 60 }
    : { ...table, shape, width: table.height };
}

export function resize(
  table: FloorTable,
  size: Partial<Pick<FloorTable, 'width' | 'height'>>,
): FloorTable {
  if (table.shape === 'rectangle') return { ...table, ...size };
  const side = size.width ?? size.height ?? table.width;
  return { ...table, width: side, height: side };
}

export const rotate = (table: FloorTable, by: number): FloorTable => ({
  ...table,
  rotation: (table.rotation + by + 360) % 360,
});

function outlineOf({
  shape,
  x,
  y,
  width,
  height,
  rotation,
}: FloorTable): Point[] {
  const at = (dx: number, dy: number) => {
    const angle = (rotation * Math.PI) / 180;
    return {
      x: x + dx * Math.cos(angle) - dy * Math.sin(angle),
      y: y + dx * Math.sin(angle) + dy * Math.cos(angle),
    };
  };
  if (shape !== 'round') {
    const [w, h] = [width / 2, height / 2];
    return [at(-w, -h), at(w, -h), at(w, h), at(-w, h)];
  }
  return Array.from({ length: 16 }, (_, index) => {
    const angle = (index * Math.PI) / 8;
    return at((width / 2) * Math.cos(angle), (width / 2) * Math.sin(angle));
  });
}

/** Two convex shapes are apart when a line along one of their sides separates them. */
function areApart(a: Point[], b: Point[]) {
  return [a, b].some((shape) =>
    shape.some((from, index) => {
      const to = shape[(index + 1) % shape.length]!;
      const across = (point: Point) =>
        (point.x - from.x) * (to.y - from.y) -
        (point.y - from.y) * (to.x - from.x);
      const [spanA, spanB] = [a, b].map((points) => points.map(across));
      const tolerance = 0.001;
      return (
        Math.max(...spanA!) <= Math.min(...spanB!) + tolerance ||
        Math.max(...spanB!) <= Math.min(...spanA!) + tolerance
      );
    }),
  );
}

/** The ids of tables that stand on another one or in a wall. */
export function findCrowded(
  room: Room,
  tables: readonly FloorTable[],
): Set<string> {
  const outlines = tables.map((table) => ({
    id: table.id,
    outline: outlineOf(table),
  }));
  const crowded = outlines.filter(
    (table) =>
      !table.outline.every((corner) => isInsideRoom(room, corner)) ||
      outlines.some(
        (other) => other !== table && !areApart(table.outline, other.outline),
      ),
  );
  return new Set(crowded.map(({ id }) => id));
}

/** A table for four in the first free place, with the next free number. */
export function newTable(
  room: Room,
  tables: readonly FloorTable[],
  id: string,
): FloorTable {
  const labels = new Set(tables.map(({ label }) => label));
  let number = 1;
  while (labels.has(String(number))) number++;
  const table: FloorTable = {
    id,
    label: String(number),
    seats: 4,
    shape: 'square',
    x: 0,
    y: 0,
    width: 80,
    height: 80,
    rotation: 0,
  };

  const { x, y, width, height } = boundsOf(room.outline);
  const places: Point[] = [];
  for (let top = snap(y + 80); top < y + height; top += 40)
    for (let left = snap(x + 80); left < x + width; left += 40)
      if (isInsideRoom(room, { x: left, y: top }))
        places.push({ x: left, y: top });
  const free = places.find(
    (place) => !findCrowded(room, [...tables, { ...table, ...place }]).has(id),
  );
  return { ...table, ...(free ?? places[0]) };
}

/** The label of each table that is empty or used twice. */
export function wrongLabels(tables: readonly FloorTable[]): Set<string> {
  const byLabel = Map.groupBy(tables, ({ label }) => label.trim());
  return new Set(
    [...byLabel]
      .filter(([label, { length }]) => label === '' || length > 1)
      .map(([label]) => label),
  );
}

export function changesOf(
  saved: readonly FloorTable[],
  draft: readonly FloorTable[],
): FloorPlanChange {
  const before = new Map(saved.map((table) => [table.id, table]));
  const after = new Set(draft.map(({ id }) => id));
  const isChanged = (table: FloorTable) => {
    const old = before.get(table.id)!;
    return (Object.keys(table) as (keyof FloorTable)[]).some(
      (field) => table[field] !== old[field],
    );
  };
  return {
    added: draft
      .filter(({ id }) => !before.has(id))
      .map(({ id: _id, ...table }) => table),
    changed: draft.filter((table) => before.has(table.id) && isChanged(table)),
    removed: saved.map(({ id }) => id).filter((id) => !after.has(id)),
  };
}

export interface History {
  /** What the server has. */
  saved: FloorTable[];
  past: FloorTable[][];
  tables: FloorTable[];
  future: FloorTable[][];
}
export type HistoryAction =
  'undo' | 'redo' | { tables: FloorTable[] } | { saved: FloorTable[] };

export const startHistory = (saved: FloorTable[]): History => ({
  saved,
  past: [],
  tables: saved,
  future: [],
});

export function changeHistory(
  history: History,
  action: HistoryAction,
): History {
  const { past, tables, future } = history;
  if (action === 'undo') {
    const previous = past.at(-1);
    if (!previous) return history;
    return {
      ...history,
      past: past.slice(0, -1),
      tables: previous,
      future: [tables, ...future],
    };
  }
  if (action === 'redo') {
    const [next, ...later] = future;
    if (!next) return history;
    return {
      ...history,
      past: [...past, tables],
      tables: next,
      future: later,
    };
  }
  if ('saved' in action) return startHistory(action.saved);
  return {
    ...history,
    past: [...past, tables],
    tables: action.tables,
    future: [],
  };
}
