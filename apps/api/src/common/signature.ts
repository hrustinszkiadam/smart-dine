import { createHmac, timingSafeEqual } from 'node:crypto';

/** The first part says what is signed, so that no signature is good for anything else. */
export function sign(secret: string, ...parts: string[]) {
  return createHmac('sha256', secret)
    .update(parts.join('\n'))
    .digest('base64url');
}

/** Takes the same time wherever the two differ. */
export function isSame(given: string, expected: string) {
  const [a, b] = [Buffer.from(given), Buffer.from(expected)];
  return a.length === b.length && timingSafeEqual(a, b);
}
