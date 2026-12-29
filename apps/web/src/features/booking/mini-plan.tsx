import type { FloorTable, Room } from '@smartdine/contracts';
import { boundsOf } from '@/features/floor-plan/geometry';
import { cn } from '@/lib/cn';

interface MiniPlanProps {
  room: Room;
  tables: readonly FloorTable[];
  selectedId: string;
  label: string;
}

/** The whole room at a glance, with only the reserved table marked. */
export function MiniPlan({ room, tables, selectedId, label }: MiniPlanProps) {
  const { x, y, width, height } = boundsOf(room.outline, 16);
  const outline = `M${room.outline.map((point) => `${point.x},${point.y}`).join('L')}Z`;

  return (
    <svg
      viewBox={`${x} ${y} ${width} ${height}`}
      role="img"
      aria-label={label}
      className="block w-full"
    >
      <path d={outline} strokeWidth={24} className="fill-surface stroke-wall" />
      {room.features.map(({ kind, from, to }, index) => {
        if (kind === 'plant') return null;
        if (kind === 'window' || kind === 'door') {
          return (
            <line
              key={index}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              strokeWidth={kind === 'door' ? 30 : 12}
              className={kind === 'door' ? 'stroke-bg' : 'stroke-surface'}
            />
          );
        }
        return (
          <rect
            key={index}
            x={Math.min(from.x, to.x)}
            y={Math.min(from.y, to.y)}
            width={Math.abs(to.x - from.x)}
            height={Math.abs(to.y - from.y)}
            rx={8}
            className="fill-sunken"
          />
        );
      })}
      {tables.map((table) => {
        const selected = table.id === selectedId;
        const style = cn(selected ? 'fill-accent' : 'fill-line');
        return (
          <g
            key={table.id}
            transform={`translate(${table.x} ${table.y}) rotate(${table.rotation})`}
          >
            {table.shape === 'round' ? (
              <circle r={table.width / 2} className={style} />
            ) : (
              <rect
                x={-table.width / 2}
                y={-table.height / 2}
                width={table.width}
                height={table.height}
                rx={8}
                className={style}
              />
            )}
            {selected && (
              <>
                <circle
                  r={Math.max(table.width, table.height) / 2 + 45}
                  fill="none"
                  strokeWidth={10}
                  className="stroke-accent"
                />
                <text
                  transform={`rotate(${-table.rotation})`}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={64}
                  className="fill-on-accent type-label tabular-nums"
                >
                  {table.label}
                </text>
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}
