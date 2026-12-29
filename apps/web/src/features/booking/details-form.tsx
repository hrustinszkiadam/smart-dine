'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Field, Input, Textarea } from '@/components/ui/field';
import type { GuestDetails } from './types';

type Required = 'name' | 'email' | 'phone';

const isValid: Record<Required, (value: string) => boolean> = {
  name: (value) => value.trim().length > 1,
  email: (value) => /^\S+@\S+\.\S+$/.test(value.trim()),
  phone: (value) => value.replace(/\D/g, '').length >= 8,
};

const fields = [
  { name: 'name', type: 'text', autoComplete: 'name' },
  { name: 'email', type: 'email', autoComplete: 'email' },
  { name: 'phone', type: 'tel', autoComplete: 'tel' },
] as const;

interface DetailsFormProps {
  id: string;
  value: GuestDetails;
  onChange: (value: GuestDetails) => void;
  onSubmit: () => void;
}

export function DetailsForm({
  id,
  value,
  onChange,
  onSubmit,
}: DetailsFormProps) {
  const t = useTranslations('Booking.details');
  const [wasSubmitted, setWasSubmitted] = useState(false);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const invalid = fields.find(({ name }) => !isValid[name](value[name]));
    if (!invalid) return onSubmit();
    setWasSubmitted(true);
    event.currentTarget
      .querySelector<HTMLInputElement>(`[name="${invalid.name}"]`)
      ?.focus();
  };

  return (
    <form id={id} noValidate onSubmit={submit} className="flex flex-col gap-4">
      {fields.map(({ name, type, autoComplete }) => (
        <Field
          key={name}
          label={t(name)}
          error={
            wasSubmitted && !isValid[name](value[name])
              ? t(`${name}Error`)
              : undefined
          }
        >
          <Input
            name={name}
            type={type}
            autoComplete={autoComplete}
            required
            value={value[name]}
            onChange={(event) =>
              onChange({ ...value, [name]: event.target.value })
            }
          />
        </Field>
      ))}
      <Field label={t('note')} hint={t('noteHint')}>
        <Textarea
          name="note"
          rows={2}
          className="min-h-16"
          autoComplete="off"
          value={value.note}
          onChange={(event) => onChange({ ...value, note: event.target.value })}
        />
      </Field>
    </form>
  );
}
