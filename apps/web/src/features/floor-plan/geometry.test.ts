import { describe, expect, it } from 'vitest';
import {
  boundsOf,
  chairPositions,
  clampView,
  fitView,
  freeEdges,
  inwardNormal,
  nearestInDirection,
  revealBox,
  zoomView,
} from './geometry';

const rounded = (values: number[]) => values.map((v) => Math.round(v) + 0);

const squareSides = (seats: number) =>
  chairPositions({ shape: 'square', seats, width: 80, height: 80 }).map(
    (chair) => chair.angle,
  );

describe('chairPositions', () => {
  it('spreads chairs evenly around a round table', () => {
    const chairs = chairPositions({
      shape: 'round',
      seats: 4,
      width: 100,
      height: 100,
    });
    expect(chairs.map((c) => c.angle)).toEqual([0, 90, 180, 270]);
    expect(rounded(chairs.map((c) => c.x))).toEqual([0, 56, 0, -56]);
    expect(rounded(chairs.map((c) => c.y))).toEqual([-56, 0, 56, 0]);
  });

  it('keeps chairs on the long sides of a rectangle', () => {
    const wide = chairPositions({
      shape: 'rectangle',
      seats: 5,
      width: 180,
      height: 80,
    });
    expect(wide.map((c) => c.angle)).toEqual([0, 0, 0, 180, 180]);
    const tall = chairPositions({
      shape: 'rectangle',
      seats: 4,
      width: 80,
      height: 180,
    });
    expect(tall.map((c) => c.angle)).toEqual([270, 270, 90, 90]);
  });

  it('seats a square table from two opposite sides first', () => {
    expect(squareSides(2)).toEqual([0, 180]);
    expect(squareSides(4)).toEqual([0, 180, 270, 90]);
    expect(squareSides(3)).toHaveLength(3);
  });
});

describe('nearestInDirection', () => {
  const items = [
    { id: 'right', x: 200, y: 10 },
    { id: 'diagonal', x: 100, y: 120 },
    { id: 'below', x: 0, y: 300 },
  ];
  const from = { x: 0, y: 0 };

  it('prefers the table in line over a closer one aside', () => {
    expect(nearestInDirection(from, items, 'right')?.id).toBe('right');
    expect(nearestInDirection(from, items, 'down')?.id).toBe('below');
  });

  it('finds nothing beyond the last table', () => {
    expect(nearestInDirection(from, items, 'left')).toBeUndefined();
  });
});

describe('view math', () => {
  const bounds = { x: -10, y: -10, width: 1000, height: 500 };
  const screen = { width: 500, height: 400 };

  it('fits and centers the room', () => {
    expect(fitView(bounds, screen)).toEqual({ scale: 0.5, x: 5, y: 80 });
  });

  it('keeps the anchor still and respects the limits', () => {
    const view = { scale: 1, x: 0, y: 0 };
    const limits = { min: 0.5, max: 2 };
    expect(zoomView(view, 2, { x: 100, y: 50 }, limits)).toEqual({
      scale: 2,
      x: -100,
      y: -50,
    });
    expect(zoomView(view, 10, { x: 0, y: 0 }, limits).scale).toBe(2);
    expect(zoomView(view, 0.1, { x: 0, y: 0 }, limits).scale).toBe(0.5);
  });

  it('does not let the room be dragged away', () => {
    const view = { scale: 1, x: 900, y: -900 };
    expect(clampView(view, bounds, screen)).toEqual({
      scale: 1,
      x: 10,
      y: -90,
    });
  });

  it('pans only as far as needed to show a table', () => {
    const view = { scale: 1, x: 0, y: 0 };
    const box = { x: 600, y: 100, width: 100, height: 100 };
    expect(revealBox(view, box, screen)).toEqual({ scale: 1, x: -200, y: 0 });
  });

  it('pads the bounds of an outline', () => {
    expect(
      boundsOf(
        [
          { x: 0, y: 0 },
          { x: 10, y: 20 },
        ],
        5,
      ),
    ).toEqual({ x: -5, y: -5, width: 20, height: 30 });
  });

  it('leaves out the sides of a block that stand against a wall', () => {
    const outline = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ];
    const corner = { x: 60, y: 10, width: 30, height: 30 };
    expect(freeEdges(corner, outline, 11)).toEqual([
      [
        { x: 90, y: 40 },
        { x: 60, y: 40 },
      ],
      [
        { x: 60, y: 40 },
        { x: 60, y: 10 },
      ],
    ]);
  });

  it('knows which side of a wall is inside', () => {
    const outline = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ];
    expect(inwardNormal(outline, { x: 20, y: 100 }, { x: 60, y: 100 }).y).toBe(
      -1,
    );
    expect(inwardNormal(outline, { x: 0, y: 20 }, { x: 0, y: 60 }).x).toBe(1);
  });
});
