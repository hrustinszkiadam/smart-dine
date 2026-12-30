'use client';

import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/cn';
import { IconButton } from './button';

interface StepperProps {
  label: string;
  value: number;
  onValueChange: (value: number) => void;
  min: number;
  max: number;
  /** 1 unless set. */
  step?: number;
  /** What screen readers announce, for example "4 guests". */
  valueText: string;
  decreaseLabel: string;
  increaseLabel: string;
  disabled?: boolean;
  className?: string;
}

export function Stepper({
  label,
  value,
  onValueChange,
  min,
  max,
  step = 1,
  valueText,
  decreaseLabel,
  increaseLabel,
  disabled,
  className,
}: StepperProps) {
  const change = (by: number) => {
    const next = value + by;
    if (next >= min && next <= max) onValueChange(next);
  };

  // aria-disabled at the limits, so that the button keeps the keyboard focus
  return (
    <fieldset
      aria-label={label}
      className={cn(
        'inline-flex h-12 items-center rounded-md border-2 border-wall bg-surface text-ink',
        className,
      )}
    >
      <IconButton
        label={decreaseLabel}
        className="size-11 focus-visible:-outline-offset-3"
        disabled={disabled}
        aria-disabled={value <= min || undefined}
        onClick={() => change(-step)}
      >
        <Minus aria-hidden size={20} strokeWidth={1.75} />
      </IconButton>
      <output
        aria-live="polite"
        className={cn(
          'min-w-12 text-center type-title tabular-nums',
          disabled && 'opacity-50',
        )}
      >
        <span aria-hidden>{value}</span>
        <span className="sr-only">{valueText}</span>
      </output>
      <IconButton
        label={increaseLabel}
        className="size-11 focus-visible:-outline-offset-3"
        disabled={disabled}
        aria-disabled={value >= max || undefined}
        onClick={() => change(step)}
      >
        <Plus aria-hidden size={20} strokeWidth={1.75} />
      </IconButton>
    </fieldset>
  );
}
