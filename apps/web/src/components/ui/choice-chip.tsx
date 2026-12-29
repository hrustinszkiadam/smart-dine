'use client';

import { Check } from 'lucide-react';
import { RadioGroup } from 'radix-ui';
import { useLayoutEffect, useRef } from 'react';
import { cn } from '@/lib/cn';

export interface Choice {
  value: string;
  label: string;
  detail?: string;
  disabled?: boolean;
}

interface ChoiceChipsProps {
  label: string;
  value: string | undefined;
  onValueChange: (value: string) => void;
  options: readonly Choice[];
  /** One row that scrolls sideways instead of wrapping. */
  scrollable?: boolean;
  className?: string;
}

export function ChoiceChips({
  label,
  value,
  onValueChange,
  options,
  scrollable = false,
  className,
}: ChoiceChipsProps) {
  const row = useRef<HTMLDivElement>(null);

  // Not scrollIntoView, which could also scroll the page
  useLayoutEffect(() => {
    const container = row.current;
    const checked = container?.querySelector('[data-state=checked]');
    if (!scrollable || !container || !checked) return;
    const outer = container.getBoundingClientRect();
    const inner = checked.getBoundingClientRect();
    container.scrollLeft +=
      inner.left - outer.left - (outer.width - inner.width) / 2;
  }, [scrollable]);

  return (
    <RadioGroup.Root
      ref={row}
      aria-label={label}
      value={value ?? ''}
      onValueChange={onValueChange}
      orientation="horizontal"
      className={cn(
        'flex gap-2',
        // The padding keeps the focus ring from being clipped by the scroll container
        scrollable ? '-m-1.5 scroll-px-4 overflow-x-auto p-1.5' : 'flex-wrap',
        className,
      )}
    >
      {options.map((option) => (
        <RadioGroup.Item
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          className="group relative flex min-h-12 min-w-24 shrink-0 flex-col items-center justify-center rounded-md border-2 border-wall bg-surface px-7 py-1 font-semibold text-ink tabular-nums transition-[color,background-color,opacity,scale] duration-200 enabled:hover:border-ink enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:border-line disabled:bg-sunken disabled:text-muted data-[state=checked]:border-accent data-[state=checked]:bg-accent data-[state=checked]:text-on-accent"
        >
          <RadioGroup.Indicator className="absolute left-1.5">
            <Check aria-hidden size={18} strokeWidth={2.5} />
          </RadioGroup.Indicator>
          <span className="group-disabled:line-through">{option.label}</span>
          {option.detail && (
            <span className="type-small whitespace-nowrap">
              {option.detail}
            </span>
          )}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
