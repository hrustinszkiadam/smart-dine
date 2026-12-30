import type { CookieOptions, Response } from 'express';
import { type Env, siteOrigins } from '../config/env.js';
import {
  createKioskToken,
  kioskCookie,
  kioskMilliseconds,
  type Unlocked,
} from './pin.js';

/** The path keeps the kiosks of two restaurants in one browser apart. */
const optionsFor = (env: Env, restaurantId: string): CookieOptions => ({
  httpOnly: true,
  secure: siteOrigins(env)[0].startsWith('https:'),
  sameSite: 'lax',
  path: `/api/v1/restaurants/${restaurantId}`,
});

export function setKioskCookie(
  response: Response,
  env: Env,
  unlocked: Unlocked,
) {
  const token = createKioskToken(env.BETTER_AUTH_SECRET, unlocked);
  response.cookie(kioskCookie, token, {
    ...optionsFor(env, unlocked.restaurantId),
    maxAge: kioskMilliseconds,
  });
}

export function clearKioskCookie(
  response: Response,
  env: Env,
  restaurantId: string,
) {
  response.clearCookie(kioskCookie, optionsFor(env, restaurantId));
}
