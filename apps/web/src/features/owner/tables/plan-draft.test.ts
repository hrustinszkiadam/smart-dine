import type { FloorTable, Room } from '@smartdine/contracts';
import { describe, expect, it } from 'vitest';
import {
  changeHistory,
  changesOf,
  findCrowded,
  newTable,
  placeTable,
  reshape,
  resize,
  rotate,
  startHistory,
  wrongLabels,
} from './plan-draft';

// An L, whose lower right corner is missing
const room: Room = {
  outline: [
    { x: 0, y: 0 },
    { x: 600, y: 0 },
    { x: 600, y: 300 },
    { x: 300, y: 300 },
    { x: 300, y: 600 },
    { x: 0, y: 600 },
  ],
  features: [],
};
const table = (changes: Partial<FloorTable> = {}): FloorTable => ({
  id: 'a',
  label: '1',
  seats: 4,
  shape: 'square',
  x: 100,
  y: 100,
  width: 80,
  height: 80,
  rotation: 0,
  ...changes,
});

describe('placeTable', () => {
  it('snaps to the grid', () => {
    expect(placeTable(room, table(), { x: 204, y: 156 })).toMatchObject({
      x: 200,
      y: 160,
    });
  });

  it('keeps a table in the room', () => {
    expect(placeTable(room, table(), { x: 450, y: 450 })).toEqual(table());
    expect(placeTable(room, table(), { x: -20, y: 100 })).toEqual(table());
  });
});

describe('the size', () => {
  it('has equal sides unless the table is a rectangle', () => {
    expect(resize(table(), { height: 100 })).toMatchObject({
      width: 100,
      height: 100,
    });
    const long = reshape(table(), 'rectangle');
    expect(long).toMatchObject({ width: 140, height: 80 });
    expect(resize(long, { width: 200 })).toMatchObject({
      width: 200,
      height: 80,
    });
    expect(reshape(long, 'round')).toMatchObject({ width: 80, height: 80 });
  });
});

it('rotates past a full turn in both directions', () => {
  expect(rotate(table(), -15).rotation).toBe(345);
  expect(rotate(table({ rotation: 345 }), 15).rotation).toBe(0);
});

const crowded = (...tables: FloorTable[]) => [...findCrowded(room, tables)];

describe('findCrowded', () => {
  it('finds tables that overlap, but not ones that touch', () => {
    expect(crowded(table(), table({ id: 'b', x: 180 }))).toEqual([]);
    expect(crowded(table(), table({ id: 'b', x: 170 }))).toEqual(['a', 'b']);
  });

  it('knows the real shape of round and rotated tables', () => {
    const diagonal = { id: 'b', x: 170, y: 170 };
    expect(crowded(table(), table(diagonal))).toEqual(['a', 'b']);
    const round = { shape: 'round' } as const;
    expect(crowded(table(round), table({ ...diagonal, ...round }))).toEqual([]);
    expect(crowded(table(), table({ id: 'b', x: 185, rotation: 45 }))).toEqual([
      'a',
      'b',
    ]);
  });

  it('finds a table that stands in a wall', () => {
    expect(crowded(table({ x: 580 }))).toEqual(['a']);
  });
});

describe('newTable', () => {
  it('takes the next number and a free place', () => {
    const tables = [table(), table({ id: 'b', label: '3', x: 200 })];
    const added = newTable(room, tables, 'new');
    expect(added.label).toBe('2');
    expect(findCrowded(room, [...tables, added]).size).toBe(0);
  });
});

it('finds empty and repeated labels', () => {
  expect([
    ...wrongLabels([
      table(),
      table({ label: '1 ' }),
      table({ label: ' ' }),
      table({ label: '2' }),
    ]),
  ]).toEqual(['1', '']);
});

it('sends only what has changed', () => {
  const kept = table();
  const moved = table({ id: 'b', x: 300 });
  const { id: _, ...added } = table({ label: '9' });
  expect(
    changesOf(
      [kept, table({ id: 'b' }), table({ id: 'c' })],
      [{ ...kept }, moved, { id: 'new', ...added }],
    ),
  ).toEqual({ added: [added], changed: [moved], removed: ['c'] });
});

it('undoes and repeats, until something else changes', () => {
  const [one, two, three] = [1, 2, 3].map((x) => [table({ x })]);
  const start = startHistory(one!);
  const after = [two!, three!]
    .map((tables) => ({ tables }))
    .reduce(changeHistory, start);
  const undone = changeHistory(after, 'undo');
  expect(undone.tables).toBe(two);
  expect(changeHistory(undone, 'redo')).toEqual(after);
  expect(changeHistory(start, 'undo')).toBe(start);
  expect(changeHistory(undone, { tables: one! }).future).toEqual([]);
  expect(changeHistory(after, { saved: three! })).toEqual(startHistory(three!));
});
