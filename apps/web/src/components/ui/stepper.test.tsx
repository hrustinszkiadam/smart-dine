// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { Stepper } from './stepper';

afterEach(cleanup);

function Example() {
  const [value, setValue] = useState(2);
  return (
    <Stepper
      label="Party size"
      value={value}
      onValueChange={setValue}
      min={1}
      max={3}
      valueText={`${value} guests`}
      decreaseLabel="Fewer"
      increaseLabel="More"
    />
  );
}

it('stays within its limits, announces the value and keeps the focus', async () => {
  const user = userEvent.setup();
  render(<Example />);
  const more = screen.getByRole('button', { name: 'More' });

  await user.click(more);
  await user.click(more);
  expect(screen.getByText('3 guests').closest('output')).not.toBeNull();
  expect(more.getAttribute('aria-disabled')).toBe('true');
  expect(document.activeElement).toBe(more);

  const fewer = screen.getByRole('button', { name: 'Fewer' });
  await user.click(fewer);
  await user.click(fewer);
  await user.click(fewer);
  expect(screen.getByText('1 guests')).toBeDefined();
});
