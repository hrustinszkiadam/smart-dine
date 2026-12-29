'use client';

import type { LucideIcon } from 'lucide-react';
import { RadioGroup } from 'radix-ui';
import { cn } from '@/lib/cn';

interface Option<Value extends string> {
  value: Value;
  label: string;
  icon?: LucideIcon;
  lang?: string;
  disabled?: boolean;
}

interface SegmentedControlProps<Value extends string> {
  label: string;
  value: Value;
  onValueChange: (value: Value) => void;
  options: readonly Option<Value>[];
  /** Shows only the icons. The labels stay as accessible names. */
  iconOnly?: boolean;
  disabled?: boolean;
  className?: string;
}

export function SegmentedControl<Value extends string>({
  label,
  value,
  onValueChange,
  options,
  iconOnly = false,
  disabled,
  className,
}: SegmentedControlProps<Value>) {
  return (
    <RadioGroup.Root
      aria-label={label}
      value={value}
      onValueChange={(next) => onValueChange(next as Value)}
      disabled={disabled}
      orientation="horizontal"
      className={cn(
        'inline-flex h-12 rounded-md border-2 border-wall bg-surface',
        className,
      )}
    >
      {options.map(
        ({ value: option, label: name, icon: Icon, lang, ...rest }) => (
          <RadioGroup.Item
            key={option}
            value={option}
            lang={lang}
            aria-label={iconOnly ? name : undefined}
            title={iconOnly ? name : undefined}
            className="inline-flex min-w-11 flex-1 items-center justify-center gap-2 rounded-md border-2 border-transparent bg-clip-padding px-3 font-medium whitespace-nowrap text-muted transition-colors duration-200 hover:text-ink disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-ink data-[state=checked]:text-surface"
            {...rest}
          >
            {Icon && <Icon aria-hidden size={20} strokeWidth={1.75} />}
            {!iconOnly && name}
          </RadioGroup.Item>
        ),
      )}
    </RadioGroup.Root>
  );
}
