import type { ErrorCode } from '@smartdine/contracts';
import { ApiError } from './api-error';
import { createClient } from './generated/client';

/** The API shares the site's address, so the session cookie goes along. */
export const api = createClient({ baseUrl: '' });

export async function answerOf<Data>(
  request: Promise<{ data?: Data; error?: unknown; response?: Response }>,
): Promise<Data> {
  const { data, error, response } = await request;
  if (data !== undefined) return data;
  const code =
    error && typeof error === 'object' && 'code' in error
      ? (error.code as ErrorCode)
      : undefined;
  const isAnswer = response && response.status < 500;
  throw new ApiError(isAnswer ? code : undefined);
}
