import { isSame, sign } from '../common/signature.js';

/** Four digits are guessed in no time without the key. The same PIN always gives the same hash, which keeps them unique. */
export const hashPin = (secret: string, restaurantId: string, pin: string) =>
  sign(secret, 'pin', restaurantId, pin);

export const kioskCookie = 'smartdine.kiosk';
const kioskHours = 12;
export const kioskMilliseconds = kioskHours * 60 * 60 * 1000;

export interface Unlocked {
  restaurantId: string;
  sessionId: string;
  employeeId: string;
}

/** Proves who unlocked the kiosk. It is worthless with another session or at another restaurant. */
export function createKioskToken(
  secret: string,
  { restaurantId, sessionId, employeeId }: Unlocked,
) {
  const expiresAt = String(Date.now() + kioskMilliseconds);
  const signature = sign(
    secret,
    'kiosk',
    restaurantId,
    sessionId,
    employeeId,
    expiresAt,
  );
  return [employeeId, expiresAt, signature].join('.');
}

export function readKioskToken(
  secret: string,
  token: string,
  { restaurantId, sessionId }: Omit<Unlocked, 'employeeId'>,
): string | null {
  const [employeeId = '', expiresAt = '', signature = ''] = token.split('.');
  const isGenuine = isSame(
    signature,
    sign(secret, 'kiosk', restaurantId, sessionId, employeeId, expiresAt),
  );
  return isGenuine && Number(expiresAt) > Date.now() ? employeeId : null;
}
