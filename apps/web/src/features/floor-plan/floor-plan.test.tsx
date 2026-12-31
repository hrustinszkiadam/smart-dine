// @vitest-environment jsdom
import type { FloorTable, TableStatus } from '@smartdine/contracts';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import messages from '../../../messages/en.json';
import { FloorPlan } from './floor-plan';
import { TableList } from './table-list';
import type { PlanTable } from './types';

const item = (
  label: string,
  x: number,
  y: number,
  status: TableStatus = 'free',
): PlanTable => ({
  table: {
    id: label,
    label,
    seats: 4,
    shape: 'square',
    x,
    y,
    width: 80,
    height: 80,
    rotation: 0,
  } satisfies FloorTable,
  status,
});

const tables = [
  item('1', 100, 100),
  item('2', 300, 100, 'unavailable'),
  item('3', 500, 100),
  item('4', 100, 300),
];

const room = {
  outline: [
    { x: 0, y: 0 },
    { x: 600, y: 0 },
    { x: 600, y: 400 },
    { x: 0, y: 400 },
  ],
  features: [],
};

beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});
afterEach(cleanup);

function setup(Component: 'plan' | 'list' = 'plan') {
  const onSelect = vi.fn();
  function Harness() {
    const [selectedId, setSelectedId] = useState<string>();
    const props = {
      tables,
      selectedId,
      label: 'Tables',
      onSelect: (id: string) => {
        onSelect(id);
        setSelectedId(id);
      },
    };
    return Component === 'plan' ? (
      <FloorPlan room={room} {...props} />
    ) : (
      <TableList {...props} />
    );
  }
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <Harness />
    </NextIntlClientProvider>,
  );
  return { onSelect, user: userEvent.setup() };
}

const option = (label: string) =>
  screen.getByRole('option', { name: new RegExp(`^Table ${label},`) });

describe('FloorPlan', () => {
  it('describes each table', () => {
    setup();
    expect(option('1').getAttribute('aria-label')).toBe(
      'Table 1, Free, 4 seats',
    );
  });

  it('selects a table by click', async () => {
    const { user, onSelect } = setup();
    await user.click(option('3'));
    expect(onSelect).toHaveBeenCalledWith('3');
    expect(option('3').getAttribute('aria-selected')).toBe('true');
  });

  it('announces but does not select an unavailable table', async () => {
    const { user, onSelect } = setup();
    expect(option('2').getAttribute('aria-disabled')).toBe('true');
    await user.click(option('2'));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('is one tab stop and moves with the arrow keys', async () => {
    const { user } = setup();
    await user.tab();
    expect(document.activeElement).toBe(option('1'));
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(option('3'));
    await user.keyboard('{Home}{ArrowDown}');
    expect(document.activeElement).toBe(option('4'));
    await user.keyboard('{End}{Home}');
    expect(document.activeElement).toBe(option('1'));
    await user.tab();
    expect(document.activeElement?.getAttribute('role')).not.toBe('option');
  });

  it.each(['{Enter}', ' '])('selects with %j', async (key) => {
    const { user, onSelect } = setup();
    await user.tab();
    await user.keyboard(key);
    expect(onSelect).toHaveBeenCalledWith('1');
  });

  it('zooms with plus and fits with zero', async () => {
    const { user } = setup();
    const fit = screen.getByRole('button', { name: 'Show the whole room' });
    expect(fit.getAttribute('aria-disabled')).toBe('true');
    await user.tab();
    await user.keyboard('+');
    expect(fit.getAttribute('aria-disabled')).toBe('false');
    await user.keyboard('0');
    expect(fit.getAttribute('aria-disabled')).toBe('true');
  });
});

// jsdom joins the text of neighboring elements without the spaces a browser adds
const button = (name: string) =>
  screen.getByRole<HTMLButtonElement>('button', {
    name: new RegExp(`^${name.replaceAll(' ', ' ?')}$`),
  });

describe('TableList', () => {
  it('offers the same tables as buttons', async () => {
    const { user, onSelect } = setup('list');
    expect(button('Table 2, 4 seats, Not available').disabled).toBe(true);
    await user.click(button('Table 4, 4 seats, Free'));
    expect(onSelect).toHaveBeenCalledWith('4');
  });
});
