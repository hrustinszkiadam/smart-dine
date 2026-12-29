import type { FloorTable, Room, RoomFeature } from '@smartdine/contracts';

type Point = Room['outline'][number];
type Rectangle = Pick<FloorTable, 'x' | 'y' | 'width' | 'height' | 'rotation'>;

export const fixtureRectangle = ({ from, to }: RoomFeature): Rectangle => ({
  x: (from.x + to.x) / 2,
  y: (from.y + to.y) / 2,
  width: Math.abs(to.x - from.x),
  height: Math.abs(to.y - from.y),
  rotation: 0,
});

function axesOf({ rotation }: Rectangle): Point[] {
  const angle = (rotation * Math.PI) / 180;
  return [
    { x: Math.cos(angle), y: Math.sin(angle) },
    { x: -Math.sin(angle), y: Math.cos(angle) },
  ];
}

const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;

function reachAlong(rectangle: Rectangle, axis: Point): number {
  const [across, down] = axesOf(rectangle);
  return (
    (Math.abs(dot(across!, axis)) * rectangle.width +
      Math.abs(dot(down!, axis)) * rectangle.height) /
    2
  );
}

/** Centimeters between two rectangles along the best separating side. Negative when they overlap. */
export function gapBetween(a: Rectangle, b: Rectangle): number {
  const between = { x: b.x - a.x, y: b.y - a.y };
  return Math.max(
    ...[...axesOf(a), ...axesOf(b)].map(
      (axis) =>
        Math.abs(dot(between, axis)) -
        reachAlong(a, axis) -
        reachAlong(b, axis),
    ),
  );
}

function isPointInside(outline: Point[], { x, y }: Point): boolean {
  let inside = false;
  outline.forEach((a, index) => {
    const b = outline.at(index - 1)!;
    const crosses =
      a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x;
    if (crosses) inside = !inside;
  });
  return inside;
}

/** Whether the rectangle, with a margin on every side, stays within the walls. */
export function fitsInside(
  outline: Point[],
  rectangle: Rectangle,
  margin: number,
): boolean {
  const [across, down] = axesOf(rectangle);
  const halfWidth = rectangle.width / 2 + margin;
  const halfHeight = rectangle.height / 2 + margin;
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i, j]) => ({
    x: rectangle.x + i! * halfWidth * across!.x + j! * halfHeight * down!.x,
    y: rectangle.y + i! * halfWidth * across!.y + j! * halfHeight * down!.y,
  }));
  const wallCorners = outline.map((point) => ({
    ...point,
    width: 0,
    height: 0,
    rotation: 0,
  }));
  return (
    corners.every((corner) => isPointInside(outline, corner)) &&
    wallCorners.every((corner) => gapBetween(rectangle, corner) >= margin)
  );
}
