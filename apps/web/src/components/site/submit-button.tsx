'use client';

import type { ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';

export function SubmitButton({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" isLoading={pending} className={className}>
      {children}
    </Button>
  );
}
