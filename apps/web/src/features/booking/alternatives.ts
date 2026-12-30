import type { FloorTable, Slot } from '@smartdine/contracts';

export interface Alternative {
  table: FloorTable;
  slot: Slot;
}

/** The nearest similar tables at the same time, then the same table at the nearest times. */
export function alternativesTo(
  lost: { table: FloorTable; startsAt: string },
  {
    tables,
    slots,
    partySize,
  }: {
    tables: readonly FloorTable[];
    slots: readonly Slot[];
    partySize: number;
  },
): Alternative[] {
  const slot = slots.find(({ startsAt }) => startsAt === lost.startsAt);
  const away = ({ x, y }: FloorTable) =>
    Math.hypot(x - lost.table.x, y - lost.table.y);
  const later = ({ startsAt }: Slot) =>
    Math.abs(Date.parse(startsAt) - Date.parse(lost.startsAt));

  const otherTables = slot
    ? tables
        .filter(
          ({ id, seats }) =>
            id !== lost.table.id &&
            seats >= partySize &&
            slot.freeTableIds.includes(id),
        )
        .toSorted((a, b) => a.seats - b.seats || away(a) - away(b))
        .slice(0, 2)
        .map((table) => ({ table, slot }))
    : [];
  const otherTimes = slots
    .filter(
      ({ startsAt, freeTableIds }) =>
        startsAt !== lost.startsAt && freeTableIds.includes(lost.table.id),
    )
    .toSorted((a, b) => later(a) - later(b))
    .slice(0, 2)
    .map((other) => ({ table: lost.table, slot: other }));
  return [...otherTables, ...otherTimes];
}
