import type { Room, RoomFeature } from '@smartdine/contracts';
import { boundsOf, freeEdges, inwardNormal, type Point } from './geometry';
import { labelPixels } from './lettering';

const WALL = 22;
const WALL_CORE = 10;

interface RoomDrawingProps {
  room: Room;
  scale: number;
  labels: { bar: string; kitchen: string };
}

export function RoomDrawing({ room, scale, labels }: RoomDrawingProps) {
  const outline = `M${room.outline.map(({ x, y }) => `${x},${y}`).join('L')}Z`;
  const of = (...kinds: RoomFeature['kind'][]) =>
    room.features.filter((feature) => kinds.includes(feature.kind));

  return (
    <g aria-hidden>
      <path d={outline} className="fill-surface" />
      {of('bar', 'kitchen').map((feature, index) => (
        <Block
          key={index}
          feature={feature}
          label={labels[feature.kind as 'bar' | 'kitchen']}
          fontSize={labelPixels(scale).detail / scale}
          outline={room.outline}
        />
      ))}
      <path
        d={outline}
        fill="none"
        strokeWidth={WALL}
        className="stroke-wall"
      />
      <path
        d={outline}
        fill="none"
        strokeWidth={WALL_CORE}
        className="stroke-sunken"
      />
      {of('window', 'door').map((feature, index) => (
        <Opening key={index} feature={feature} outline={room.outline} />
      ))}
      {of('plant').map((feature, index) => (
        <Plant key={index} feature={feature} />
      ))}
    </g>
  );
}

function Opening({
  feature: { kind, from, to },
  outline,
}: {
  feature: RoomFeature;
  outline: Room['outline'];
}) {
  const inward = inwardNormal(outline, from, to);
  const width = Math.hypot(to.x - from.x, to.y - from.y);
  const off = (point: Point, distance: number) =>
    `${point.x + inward.x * distance},${point.y + inward.y * distance}`;
  const across = (distance: number) =>
    `M${off(from, distance)}L${off(to, distance)}`;
  const jambs = [from, to]
    .map((end) => `M${off(end, -WALL / 2)}L${off(end, WALL / 2)}`)
    .join('');

  return (
    <g fill="none" className="stroke-wall">
      <path d={across(0)} strokeWidth={WALL} className="stroke-surface" />
      <path d={jambs} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
      {kind === 'window' ? (
        <path
          d={across(-WALL / 2 + 1) + across(0) + across(WALL / 2 - 1)}
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
      ) : (
        <>
          <path
            d={`M${off(from, WALL / 2)}L${off(from, WALL / 2 + width)}`}
            strokeWidth={2.5}
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={`M${off(from, WALL / 2 + width)}A${width},${width} 0 0 ${
              (to.x - from.x) * inward.y - (to.y - from.y) * inward.x > 0
                ? 0
                : 1
            } ${off(to, WALL / 2)}`}
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        </>
      )}
    </g>
  );
}

function Block({
  feature: { kind, from, to },
  label,
  fontSize,
  outline,
}: {
  feature: RoomFeature;
  label: string;
  fontSize: number;
  outline: Room['outline'];
}) {
  const box = boundsOf([from, to]);
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const vertical = box.height > box.width * 1.5;
  const inner = kind === 'bar' ? 14 : 22;
  const free = freeEdges(box, outline, WALL / 2 + 1);
  const againstWall = free.length < 4;

  return (
    <g className="stroke-wall" strokeWidth={1.25}>
      <rect
        {...box}
        rx={againstWall ? 0 : 6}
        className={againstWall ? 'fill-sunken stroke-none' : 'fill-sunken'}
        vectorEffect="non-scaling-stroke"
      />
      {againstWall && (
        <path
          d={free.map(([a, b]) => `M${a.x},${a.y}L${b.x},${b.y}`).join('')}
          fill="none"
          vectorEffect="non-scaling-stroke"
        />
      )}
      <rect
        x={box.x + inner}
        y={box.y + inner}
        width={box.width - inner * 2}
        height={box.height - inner * 2}
        rx={3}
        fill="none"
        strokeWidth={0.75}
        vectorEffect="non-scaling-stroke"
      />
      <text
        x={center.x}
        y={center.y}
        fontSize={fontSize}
        textAnchor="middle"
        dominantBaseline="central"
        transform={vertical ? `rotate(-90 ${center.x} ${center.y})` : undefined}
        className="fill-muted stroke-none type-label select-none"
      >
        {label}
      </text>
    </g>
  );
}

const leaves = [0, 40, 80, 120, 160, 200, 240, 280, 320];

function Plant({ feature: { from, to } }: { feature: RoomFeature }) {
  const box = boundsOf([from, to]);
  const radius = Math.min(box.width, box.height) / 2;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  return (
    <g
      transform={`translate(${x} ${y}) rotate(${(x * 7 + y * 3) % 360})`}
      fill="none"
      className="stroke-line"
      strokeWidth={1}
    >
      <circle r={radius} vectorEffect="non-scaling-stroke" />
      <circle r={radius * 0.34} vectorEffect="non-scaling-stroke" />
      {leaves.map((angle, index) => (
        <line
          key={angle}
          transform={`rotate(${angle})`}
          y2={-radius * (index % 2 ? 0.7 : 0.86)}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </g>
  );
}
