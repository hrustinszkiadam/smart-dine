import { describe, expect, it } from 'vitest';
import { moveCategory, moveItem } from './menu-order';

const order = [
  { id: 'soups', itemIds: ['bean', 'fish'] },
  { id: 'mains', itemIds: ['stew'] },
  { id: 'sweets', itemIds: [] },
];
const items = (result: typeof order | undefined) =>
  result?.map(({ itemIds }) => itemIds.join());

describe('moveItem', () => {
  it('swaps neighbors in a category', () => {
    expect(items(moveItem(order, 'bean', 1))).toEqual([
      'fish,bean',
      'stew',
      '',
    ]);
    expect(items(moveItem(order, 'fish', -1))).toEqual([
      'fish,bean',
      'stew',
      '',
    ]);
  });

  it('moves on into the neighboring category', () => {
    expect(items(moveItem(order, 'fish', 1))).toEqual([
      'bean',
      'fish,stew',
      '',
    ]);
    expect(items(moveItem(order, 'stew', -1))).toEqual([
      'bean,fish,stew',
      '',
      '',
    ]);
    expect(items(moveItem(order, 'stew', 1))).toEqual([
      'bean,fish',
      '',
      'stew',
    ]);
  });

  it('stops at the top of the menu', () => {
    expect(moveItem(order, 'bean', -1)).toBeUndefined();
  });
});

it('moves a category with its dishes', () => {
  expect(moveCategory(order, 'mains', -1)?.map(({ id }) => id)).toEqual([
    'mains',
    'soups',
    'sweets',
  ]);
  expect(moveCategory(order, 'soups', -1)).toBeUndefined();
  expect(moveCategory(order, 'sweets', 1)).toBeUndefined();
});
