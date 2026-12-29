'use client';

import { useFormatter, useTranslations } from 'next-intl';
import Form from 'next/form';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { useClockTime } from './format';

export interface SearchOptions {
  cities: { value: string; label: string }[];
  /** ISO dates, starting with today. */
  days: string[];
  times: string[];
  partySizes: number[];
  defaults: { city: string; time: string; guests: number };
}

export interface SearchValues {
  city: string;
  day: string;
  time: string;
  guests: number;
}

export function SearchForm({
  options: { cities, days, times, partySizes },
  values,
  onChange,
  action,
  isPrimary,
}: {
  options: SearchOptions;
  values: SearchValues;
  onChange: (change: Partial<SearchValues>) => void;
  /** The localized path that shows the results. */
  action: string;
  isPrimary: boolean;
}) {
  const t = useTranslations('Home.search');
  const format = useFormatter();
  const clock = useClockTime();

  const dayName = (day: string, index: number) => {
    if (index === 0) return t('today');
    if (index === 1) return t('tomorrow');
    return format.dateTime(new Date(`${day}T12:00:00Z`), {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
  };

  return (
    <search aria-label={t('label')}>
      <Form
        action={action}
        className="grid grid-cols-2 gap-x-3 gap-y-3 md:grid-cols-4 lg:grid-cols-2"
      >
        <Field label={t('city')}>
          <Select
            name="city"
            value={values.city}
            onChange={(event) => onChange({ city: event.target.value })}
          >
            {cities.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('day')}>
          <Select
            name="day"
            value={values.day}
            onChange={(event) => onChange({ day: event.target.value })}
          >
            {days.map((day, index) => (
              <option key={day} value={day}>
                {dayName(day, index)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('time')}>
          <Select
            name="time"
            value={values.time}
            onChange={(event) => onChange({ time: event.target.value })}
          >
            {times.map((time) => (
              <option key={time} value={time}>
                {clock(time)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('party')}>
          <Select
            name="guests"
            value={values.guests}
            onChange={(event) =>
              onChange({ guests: Number(event.target.value) })
            }
          >
            {partySizes.map((count) => (
              <option key={count} value={count}>
                {t('guests', { count })}
              </option>
            ))}
          </Select>
        </Field>
        <Button
          type="submit"
          variant={isPrimary ? 'primary' : 'secondary'}
          className="col-span-full mt-1"
        >
          {t('submit')}
        </Button>
      </Form>
    </search>
  );
}
