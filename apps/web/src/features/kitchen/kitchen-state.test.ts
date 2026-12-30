import type { KitchenTicket, OrderedItem } from '@smartdine/contracts';
import { describe, expect, it } from 'vitest';
import { moved, withTicket } from './kitchen-state';

const ticket = (id: string, minute: number) =>
  ({
    id,
    status: 'queued',
    version: 1,
    orderedAt: `2027-03-05T18:0${minute}:00.000Z`,
    items: [{ status: 'queued' }, { status: 'voided' }] as OrderedItem[],
  }) as KitchenTicket;

describe('a move in the kitchen', () => {
  it('takes every item along, except the voided ones', () => {
    const next = moved(ticket('a', 1), 'preparing');
    expect(next).toMatchObject({ status: 'preparing', version: 2 });
    expect(next.items.map(({ status }) => status)).toEqual([
      'preparing',
      'voided',
    ]);
  });

  it('puts a served ticket back in its old place', () => {
    const tickets = [ticket('a', 1), ticket('c', 3)];
    const ids = withTicket(tickets, ticket('b', 2)).map(({ id }) => id);
    expect(ids).toEqual(['a', 'b', 'c']);
  });
});
