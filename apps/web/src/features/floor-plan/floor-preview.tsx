'use client';

import type { Room } from '@smartdine/contracts';
import { FloorPlan } from '@/features/floor-plan/floor-plan';
import type { PlanTable } from '@/features/floor-plan/types';

/** A picture of a floor plan: nothing in it can be focused or pressed. */
export function FloorPreview({
  room,
  tables,
  label,
}: {
  room: Room;
  tables: PlanTable[];
  label: string;
}) {
  return (
    <figure>
      <figcaption className="sr-only">{label}</figcaption>
      <div inert>
        <FloorPlan
          room={room}
          tables={tables}
          label={label}
          onSelect={() => {}}
          controls={false}
        />
      </div>
    </figure>
  );
}
