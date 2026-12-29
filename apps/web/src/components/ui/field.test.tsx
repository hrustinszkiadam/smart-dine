// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Field, Input } from './field';
import { Select } from './select';

afterEach(cleanup);

it('connects the label, hint and error to the control', () => {
  render(
    <Field label="Email" hint="For the confirmation" error="Add a domain">
      <Input />
    </Field>,
  );
  const input = screen.getByLabelText('Email');
  const described = input
    .getAttribute('aria-describedby')!
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent);

  expect(described).toEqual(['For the confirmation', 'Add a domain']);
  expect(input.getAttribute('aria-invalid')).toBe('true');
});

it('leaves a valid control without error attributes', () => {
  render(
    <Field label="Area">
      <Select />
    </Field>,
  );
  const select = screen.getByLabelText('Area');

  expect(select.hasAttribute('aria-describedby')).toBe(false);
  expect(select.hasAttribute('aria-invalid')).toBe(false);
});
