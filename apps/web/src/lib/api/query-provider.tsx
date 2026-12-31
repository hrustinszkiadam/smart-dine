'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { ApiError } from './api-error';

const maxRetries = 2;

/** Repeating a request that was refused gives the same answer. */
const mayRetry = (failures: number, error: Error) =>
  failures < maxRetries && !(error instanceof ApiError && error.code);

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: mayRetry, staleTime: 10_000 } },
      }),
  );
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
