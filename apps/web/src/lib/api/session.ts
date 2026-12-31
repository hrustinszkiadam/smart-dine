import type { Me, SignInProvider } from '@smartdine/contracts';
import { ApiError } from './api-error';

// Every public page loads this, so it does without the generated client

const changeEvent = 'accountchange';

export function subscribeToAccount(onChange: () => void) {
  addEventListener(changeEvent, onChange);
  return () => removeEventListener(changeEvent, onChange);
}

async function jsonOf(response: Response): Promise<unknown> {
  if (response.ok) return response.json();
  throw new ApiError(response.status === 429 ? 'RATE_LIMITED' : undefined);
}

const postToAuth = async (path: string, body: object = {}) =>
  jsonOf(
    await fetch(`/api/auth${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );

export const getCurrentUser = async () =>
  (await jsonOf(await fetch('/api/v1/me'))) as Me;

/** Booking needs no sign-in: a visitor gets an account that only this browser can open. */
export async function ensureUser(): Promise<Me['user']> {
  const { user } = await getCurrentUser();
  if (!user) await postToAuth('/sign-in/anonymous');
  return user;
}

/** Leaves the site for the provider's page, and returns to one of the two paths. */
export async function signInWith(
  provider: SignInProvider,
  { returnTo, failedTo }: { returnTo: string; failedTo: string },
) {
  const { url } = (await postToAuth('/sign-in/social', {
    provider,
    callbackURL: returnTo,
    errorCallbackURL: failedTo,
  })) as { url: string };
  window.location.assign(url);
}

export async function signOut() {
  await postToAuth('/sign-out');
  dispatchEvent(new Event(changeEvent));
}

export async function deleteAccount() {
  await postToAuth('/delete-user');
  dispatchEvent(new Event(changeEvent));
}
