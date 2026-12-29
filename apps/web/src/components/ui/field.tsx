'use client';

import { CircleAlert } from 'lucide-react';
import {
  createContext,
  useContext,
  useId,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/cn';

interface Control {
  id: string;
  'aria-describedby': string | undefined;
  'aria-invalid': true | undefined;
}

const FieldContext = createContext<Control | undefined>(undefined);

export function useFieldControl() {
  return useContext(FieldContext);
}

export const controlStyles =
  'w-full rounded-md border-2 border-wall bg-surface px-3 text-base text-ink transition-colors duration-200 enabled:hover:border-ink disabled:cursor-not-allowed disabled:bg-sunken disabled:text-muted aria-invalid:border-danger aria-invalid:enabled:hover:border-danger';

export function FieldError({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  return (
    <p id={id} className="flex gap-1.5 type-small text-danger">
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      {children}
    </p>
  );
}

interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  /** One Input, Textarea or Select. */
  children: ReactNode;
  className?: string;
}

export function Field({ label, hint, error, children, className }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="type-small text-muted">
          {hint}
        </p>
      )}
      <FieldContext
        value={{
          id,
          'aria-describedby':
            [hintId, errorId].filter(Boolean).join(' ') || undefined,
          'aria-invalid': error ? true : undefined,
        }}
      >
        {children}
      </FieldContext>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      {...useFieldControl()}
      className={cn(controlStyles, 'h-12', className)}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      {...useFieldControl()}
      rows={3}
      className={cn(controlStyles, 'min-h-24 py-2', className)}
      {...props}
    />
  );
}
