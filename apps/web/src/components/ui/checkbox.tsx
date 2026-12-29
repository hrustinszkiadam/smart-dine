'use client';

import { Check } from 'lucide-react';
import { Checkbox as Primitive } from 'radix-ui';
import { useId, type ComponentProps, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { FieldError } from './field';

type CheckboxProps = ComponentProps<typeof Primitive.Root> & {
  label: ReactNode;
  error?: string;
};

export function Checkbox({ label, error, className, ...props }: CheckboxProps) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className={className}>
      <div className="flex min-h-12 items-center">
        <Primitive.Root
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="peer flex size-6 shrink-0 items-center justify-center rounded-sm border-2 border-wall bg-surface transition-colors duration-200 enabled:hover:border-ink disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger data-[state=checked]:border-ink data-[state=checked]:bg-ink data-[state=checked]:text-surface"
          {...props}
        >
          <Primitive.Indicator>
            <Check aria-hidden size={18} strokeWidth={3} />
          </Primitive.Indicator>
        </Primitive.Root>
        <label
          htmlFor={id}
          className={cn(
            'cursor-pointer self-stretch py-3 pl-3',
            'peer-disabled:cursor-not-allowed peer-disabled:opacity-50',
          )}
        >
          {label}
        </label>
      </div>
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}
