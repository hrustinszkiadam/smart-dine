import type { FloorTable, Room } from '@smartdine/contracts';

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export type Box = Point & Size;

/** Turns centimeters into screen pixels: `pixel = point * scale + offset`. */
export interface View extends Point {
  scale: number;
}

export const CHAIR = { width: 44, depth: 40, tuck: 14 };
/** How far a chair sticks out from under its table. */
export const CHAIR_REACH = CHAIR.depth - CHAIR.tuck;

export interface Chair extends Point {
  /** Degrees. At 0 the chair stands above the table, with its back away from it. */
  angle: number;
}

const sides = [
  { angle: 0, x: 0, y: -1 },
  { angle: 180, x: 0, y: 1 },
  { angle: 270, x: -1, y: 0 },
  { angle: 90, x: 1, y: 0 },
] as const;

// The server's and the browser's trigonometry differ in the last digit, which breaks hydration
const round = (value: number) => Math.round(value * 100) / 100;

/** Chair centers around a table centered on 0,0 and not yet rotated. */
export function chairPositions({
  shape,
  seats,
  width,
  height,
}: Pick<FloorTable, 'shape' | 'seats' | 'width' | 'height'>): Chair[] {
  const out = CHAIR.depth / 2 - CHAIR.tuck;

  if (shape === 'round') {
    const radius = width / 2 + out;
    return Array.from({ length: seats }, (_, index) => {
      const angle = (360 / seats) * index;
      const radians = (angle * Math.PI) / 180;
      return {
        x: round(radius * Math.sin(radians)),
        y: round(-radius * Math.cos(radians)),
        angle,
      };
    });
  }

  const tall = height > width;
  const usable =
    shape === 'square' ? sides : sides.slice(...(tall ? [2, 4] : [0, 2]));

  return usable.flatMap((side, sideIndex) => {
    const count = Math.ceil((seats - sideIndex) / usable.length);
    const length = side.x === 0 ? width : height;
    return Array.from({ length: count }, (_, index) => {
      const along = (length / count) * (index + 0.5) - length / 2;
      return {
        x: side.x === 0 ? along : side.x * (width / 2 + out),
        y: side.y === 0 ? along : side.y * (height / 2 + out),
        angle: side.angle,
      };
    });
  });
}

/** The room that upright text has inside a table that may be rotated. */
export function uprightSize({ width, height, rotation }: FloorTable): Size {
  if (rotation % 180 === 0) return { width, height };
  if (rotation % 180 === 90) return { width: height, height: width };
  const side = Math.min(width, height);
  return { width: side, height: side };
}

export type Direction = 'up' | 'down' | 'left' | 'right';

const vectors: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export function nearestInDirection<Item extends Point>(
  from: Point,
  items: readonly Item[],
  direction: Direction,
): Item | undefined {
  const vector = vectors[direction];
  let best: Item | undefined;
  let bestScore = Infinity;
  for (const item of items) {
    const dx = item.x - from.x;
    const dy = item.y - from.y;
    const ahead = dx * vector.x + dy * vector.y;
    if (ahead <= 0) continue;
    const aside = Math.abs(dx * vector.y - dy * vector.x);
    // Weighting the sideways distance keeps the arrows inside a row or column
    const score = ahead + 2 * aside;
    if (score < bestScore) {
      best = item;
      bestScore = score;
    }
  }
  return best;
}

export function boundsOf(points: readonly Point[], padding = 0): Box {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const x = Math.min(...xs) - padding;
  const y = Math.min(...ys) - padding;
  return {
    x,
    y,
    width: Math.max(...xs) + padding - x,
    height: Math.max(...ys) + padding - y,
  };
}

export function fitView(bounds: Box, screen: Size, align?: 'top'): View {
  const scale = Math.min(
    screen.width / bounds.width,
    screen.height / bounds.height,
  );
  return {
    scale,
    x: (screen.width - bounds.width * scale) / 2 - bounds.x * scale,
    y:
      (align === 'top' ? 0 : (screen.height - bounds.height * scale) / 2) -
      bounds.y * scale,
  };
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

/** Centers a plan that is smaller than the screen, and stops a larger one at its edges. */
export function clampView(
  view: View,
  bounds: Box,
  screen: Size,
  align?: 'top',
): View {
  const axis = (
    offset: number,
    start: number,
    length: number,
    room: number,
    atStart = false,
  ) => {
    const content = length * view.scale;
    const left = start * view.scale;
    if (content <= room) return (atStart ? 0 : (room - content) / 2) - left;
    return clamp(offset, room - content - left, -left);
  };
  return {
    scale: view.scale,
    x: axis(view.x, bounds.x, bounds.width, screen.width),
    y: axis(view.y, bounds.y, bounds.height, screen.height, align === 'top'),
  };
}

/** Changes the scale while the plan stays still under `anchor` (screen pixels). */
export function zoomView(
  view: View,
  factor: number,
  anchor: Point,
  limits: { min: number; max: number },
): View {
  const scale = clamp(view.scale * factor, limits.min, limits.max);
  const ratio = scale / view.scale;
  return {
    scale,
    x: anchor.x - (anchor.x - view.x) * ratio,
    y: anchor.y - (anchor.y - view.y) * ratio,
  };
}

/** How far a span on screen has to move to lie inside 0..room. */
function shiftInto(start: number, length: number, room: number) {
  if (start < 0) return -start;
  return Math.min(0, Math.max(room - start - length, -start));
}

/** Moves the view as little as needed to show `box` (centimeters). */
export function revealBox(view: View, box: Box, screen: Size): View {
  return {
    scale: view.scale,
    x:
      view.x +
      shiftInto(
        box.x * view.scale + view.x,
        box.width * view.scale,
        screen.width,
      ),
    y:
      view.y +
      shiftInto(
        box.y * view.scale + view.y,
        box.height * view.scale,
        screen.height,
      ),
  };
}

function contains(polygon: Room['outline'], { x, y }: Point) {
  let inside = false;
  polygon.forEach((a, index) => {
    const b = polygon[(index + 1) % polygon.length]!;
    if (
      a.y > y !== b.y > y &&
      x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)
    )
      inside = !inside;
  });
  return inside;
}

/** The unit vector from a wall opening into the room. */
export function inwardNormal(
  outline: Room['outline'],
  from: Point,
  to: Point,
): Point {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const normal = { x: -(to.y - from.y) / length, y: (to.x - from.x) / length };
  const probe = {
    x: (from.x + to.x) / 2 + normal.x * 5,
    y: (from.y + to.y) / 2 + normal.y * 5,
  };
  return contains(outline, probe) ? normal : { x: -normal.x, y: -normal.y };
}

/** The sides of `box` that do not lie within `reach` of the outline, as point pairs. */
export function freeEdges(
  box: Box,
  outline: Room['outline'],
  reach: number,
): [Point, Point][] {
  const { x, y, width, height } = box;
  const corners = [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
  const distance = (point: Point, a: Point, b: Point) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const along = clamp(
      ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy),
      0,
      1,
    );
    return Math.hypot(point.x - a.x - along * dx, point.y - a.y - along * dy);
  };
  return corners
    .map((from, index): [Point, Point] => [from, corners[(index + 1) % 4]!])
    .filter(([from, to]) => {
      const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
      return outline.every(
        (a, index) =>
          distance(middle, a, outline[(index + 1) % outline.length]!) > reach,
      );
    });
}
