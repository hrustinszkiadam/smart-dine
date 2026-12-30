import 'server-only';

import { createClient } from './generated/client';

const timeoutMs = 10_000;

/** `API_URL` exists only at runtime, so the client is created for each request. */
export function connect() {
  const baseUrl = process.env.API_URL;
  if (!baseUrl) throw new Error('API_URL is not set');
  return {
    client: createClient({ baseUrl }),
    signal: AbortSignal.timeout(timeoutMs),
  };
}

/** Throws on every failure, because Next.js caches what is returned but never an error. */
export function dataOf<Data>(result: {
  data?: Data;
  error?: unknown;
  response?: Response;
}): Data {
  if (result.data === undefined) {
    throw new Error(
      `The API request failed with status ${result.response?.status ?? 'none'}`,
      { cause: result.error },
    );
  }
  return result.data;
}
