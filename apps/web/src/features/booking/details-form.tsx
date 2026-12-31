'use client';

import { guestDetailsSchema } from '@smartdine/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { textLink } from '@/components/site/styles';
import { Field, Input, Textarea } from '@/components/ui/field';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import type { GuestDetails } from './types';

const fields = [
  { name: 'name', type: 'text', autoComplete: 'name', maxLength: 100 },
  { name: 'email', type: 'email', autoComplete: 'email', maxLength: 254 },
  { name: 'phone', type: 'tel', autoComplete: 'tel', maxLength: 30 },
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

  const isValid = (name: keyof GuestDetails) =>
    guestDetailsSchema.shape[name].safeParse(value[name]).success;

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const invalid = fields.find(({ name }) => !isValid(name));
    if (!invalid) return onSubmit();
    setWasSubmitted(true);
    event.currentTarget
      .querySelector<HTMLInputElement>(`[name="${invalid.name}"]`)
      ?.focus();
  };

  return (
    <form id={id} noValidate onSubmit={submit} className="flex flex-col gap-4">
      {fields.map(({ name, type, autoComplete, maxLength }) => (
        <Field
          key={name}
          label={t(name)}
          error={wasSubmitted && !isValid(name) ? t(`${name}Error`) : undefined}
        >
          <Input
            name={name}
            type={type}
            autoComplete={autoComplete}
            maxLength={maxLength}
            spellCheck={false}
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
          maxLength={500}
          value={value.note}
          onChange={(event) => onChange({ ...value, note: event.target.value })}
        />
      </Field>
      <Link
        href="/privacy#bookings"
        className={cn(textLink, 'self-start type-small')}
      >
        {t('privacy')}
      </Link>
    </form>
  );
}
