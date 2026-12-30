import { isSame, sign } from '../common/signature.js';

/** Opens one reservation without a session, for links in emails. Always the same for a reservation. */
export const createReservationToken = (secret: string, id: string) =>
  `${id}.${sign(secret, 'reservation', id)}`;

export function readReservationToken(
  secret: string,
  token: string,
): string | null {
  const [id = '', signature = ''] = token.split('.');
  return isSame(signature, sign(secret, 'reservation', id)) ? id : null;
}
