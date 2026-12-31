import type { Room } from './floor.js';

export function isInsideRoom(
  { outline }: Pick<Room, 'outline'>,
  { x, y }: { x: number; y: number },
): boolean {
  let isInside = false;
  outline.forEach((a, index) => {
    const b = outline[(index + 1) % outline.length]!;
    if (
      a.y > y !== b.y > y &&
      x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)
    )
      isInside = !isInside;
  });
  return isInside;
}
