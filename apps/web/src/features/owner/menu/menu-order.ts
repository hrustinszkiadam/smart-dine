import type { Menu, MenuOrder } from '@smartdine/contracts';

type Order = MenuOrder['categories'];

export const orderOf = ({ categories }: Menu): Order =>
  categories.map(({ id, items }) => ({
    id,
    itemIds: items.map((item) => item.id),
  }));

function swap<Item>(list: readonly Item[], index: number, by: 1 | -1) {
  const moved = list.toSpliced(index, 1);
  return moved.toSpliced(index + by, 0, list[index]!);
}

/** Undefined when it is already at that end. */
export function moveCategory(order: Order, id: string, by: 1 | -1) {
  const index = order.findIndex((category) => category.id === id);
  return order[index + by] && swap(order, index, by);
}

/** At the end of a category, a dish moves on into the next one. */
export function moveItem(
  order: Order,
  itemId: string,
  by: 1 | -1,
): Order | undefined {
  const index = order.findIndex(({ itemIds }) => itemIds.includes(itemId));
  const { id, itemIds } = order[index]!;
  const place = itemIds.indexOf(itemId);
  if (itemIds[place + by]) {
    return order.with(index, { id, itemIds: swap(itemIds, place, by) });
  }
  const next = order[index + by];
  return (
    next &&
    order
      .with(index, { id, itemIds: itemIds.toSpliced(place, 1) })
      .with(index + by, {
        id: next.id,
        itemIds:
          by === 1 ? [itemId, ...next.itemIds] : [...next.itemIds, itemId],
      })
  );
}
