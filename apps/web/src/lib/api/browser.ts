import type { ErrorCode, Me, SignInProvider } from '@smartdine/contracts';
import { getMe } from './generated';
import { createClient } from './generated/client';

/** The API shares the site's address, so the session cookie goes along. */
export const api = createClient({ baseUrl: '' });

export class ApiError extends Error {
  /** Without a code there was no usable answer, so the request may be repeated. */
  constructor(readonly code?: ErrorCode) {
    super(`The API request failed: ${code ?? 'no answer'}`);
  }
}

export async function answerOf<Data>(
  request: Promise<{ data?: Data; error?: unknown; response?: Response }>,
): Promise<Data> {
  const { data, error, response } = await request;
  if (data !== undefined) return data;
  const code =
    error && typeof error === 'object' && 'code' in error
      ? (error.code as ErrorCode)
      : undefined;
  const isAnswer = response && (response.status < 500 || code === 'DEMO_BUSY');
  throw new ApiError(isAnswer ? code : undefined);
}

async function postToAuth(path: string, body: object = {}): Promise<unknown> {
  const response = await fetch(`/api/auth${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (response.ok) return response.json();
  throw new ApiError(response.status === 429 ? 'RATE_LIMITED' : undefined);
}

export function getCurrentUser(): Promise<Me> {
  return answerOf(getMe({ client: api }));
}

/** Booking needs no sign-in: a visitor gets an account that only this browser can open. */
export async function ensureUser(): Promise<Me['user']> {
  const { user } = await getCurrentUser();
  if (!user) await postToAuth('/sign-in/anonymous');
  return user;
}

/** Leaves the site for the provider's page, and returns to `returnTo`. */
export async function signInWith(provider: SignInProvider, returnTo: string) {
  const { url } = (await postToAuth('/sign-in/social', {
    provider,
    callbackURL: returnTo,
    errorCallbackURL: returnTo,
  })) as { url: string };
  window.location.assign(url);
}

export const signOut = () => postToAuth('/sign-out');
export const deleteAccount = () => postToAuth('/delete-user');
