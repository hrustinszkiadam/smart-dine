import { describe, expect, it } from 'vitest';
import { applyAction, type FloorState } from './floor-state';

const floor: FloorState = {
  visits: [{ label: '9', status: 'reserved', guests: 8, time: '18:30' }],
  arrivals: [{ id: 'a', time: '18:30', name: 'A', guests: 8, table: '9' }],
};

describe('applyAction', () => {
  it('takes the arrival off the list when its party is seated', () => {
    const next = applyAction(
      floor,
      '9',
      { type: 'seated', guests: 8 },
      '18:42',
    );
    expect(next.arrivals).toEqual([]);
    expect(next.visits[0]).toMatchObject({ status: 'seated', time: '18:42' });
  });

  it('keeps a later reservation when walk-ins are seated', () => {
    const free: FloorState = {
      ...floor,
      visits: [{ label: '9', status: 'free', time: '18:30' }],
    };
    const next = applyAction(free, '9', { type: 'seated', guests: 2 }, '17:00');
    expect(next.arrivals).toHaveLength(1);
    expect(
      applyAction(next, '9', { type: 'cleared' }, '18:00').visits[0],
    ).toMatchObject({ status: 'free', time: '18:30' });
  });
});
