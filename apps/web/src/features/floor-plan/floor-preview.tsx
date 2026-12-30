import type { Room } from '@smartdine/contracts';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { boundsOf } from './geometry';
import { RoomDrawing } from './room-drawing';
import { TableDrawing } from './table-drawing';
import type { PlanTable } from './types';

/** Pixels per centimeter that the lettering is sized for, between a phone's and a desktop's. */
const scale = 0.32;

/** A picture of a floor plan, which needs no JavaScript in the browser. */
export function FloorPreview({
  room,
  tables,
  label,
}: {
  room: Room;
  tables: PlanTable[];
  label: string;
}) {
  const t = useTranslations('FloorPlan');
  const id = useId();
  const { x, y, width, height } = boundsOf(room.outline, 12);

  return (
    <figure>
      <figcaption className="sr-only">{label}</figcaption>
      <svg
        aria-hidden
        viewBox={`${x} ${y} ${width} ${height}`}
        className="block h-auto w-full"
      >
        <RoomDrawing
          room={room}
          scale={scale}
          labels={{ bar: t('bar'), kitchen: t('kitchen') }}
        />
        {tables.map((item) => (
          <TableDrawing
            key={item.table.id}
            item={item}
            selected={false}
            scale={scale}
            hatch={`${id}${item.table.id}`}
          />
        ))}
      </svg>
    </figure>
  );
}
