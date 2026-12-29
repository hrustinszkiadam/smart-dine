'use client';

import { LoaderCircle } from 'lucide-react';
import { useLinkStatus } from 'next/link';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';

/** Covers its nearest positioned parent, and shows when the next page takes a moment. */
export function PendingLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="underline-offset-4 group-hover:underline after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-4 focus-visible:after:outline-ink"
    >
      {children}
      <PendingMark />
    </Link>
  );
}

function PendingMark() {
  const { pending } = useLinkStatus();
  return (
    <LoaderCircle
      aria-hidden
      data-pending={pending || undefined}
      className="invisible ml-2 inline-block size-4 align-[-0.1em] data-pending:visible data-pending:animate-spin"
    />
  );
}
