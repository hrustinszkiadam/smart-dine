// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { ChoiceChips } from './choice-chip';

afterEach(cleanup);

function Example() {
  const [value, setValue] = useState('18:00');
  return (
    <ChoiceChips
      label="Time"
      value={value}
      onValueChange={setValue}
      options={[
        { value: '18:00', label: '18:00' },
        { value: '18:30', label: '18:30', disabled: true },
        { value: '19:00', label: '19:00' },
      ]}
    />
  );
}

it('is one tab stop, and arrows select the next available choice', async () => {
  const user = userEvent.setup();
  render(<Example />);
  const first = screen.getByRole('radio', { name: '18:00' });
  const last = screen.getByRole('radio', { name: '19:00' });

  await user.tab();
  expect(document.activeElement).toBe(first);

  await user.keyboard('{ArrowRight>}');
  await waitFor(() => expect(last.getAttribute('aria-checked')).toBe('true'));
  await user.keyboard('{/ArrowRight}');
  expect(document.activeElement).toBe(last);

  await user.tab();
  expect(document.activeElement).toBe(document.body);
});
