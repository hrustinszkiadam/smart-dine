import { createHash } from 'node:crypto';
import { schema, type Transaction } from '@smartdine/db';
import { and, eq } from 'drizzle-orm';
import { CodedException } from '../common/coded.exception.js';

const { idempotencyKeys } = schema;

/**
 * Runs `work` once per key and user. A repeated request gets the first answer again.
 * A failure rolls the key back too, so the same key may be tried again.
 */
export async function once<T extends object>(
  tx: Transaction,
  { userId, key, request }: { userId: string; key: string; request: unknown },
  work: () => Promise<T>,
): Promise<T> {
  const requestHash = createHash('sha256')
    .update(JSON.stringify(request))
    .digest('hex');
  const isThisKey = and(
    eq(idempotencyKeys.userId, userId),
    eq(idempotencyKeys.key, key),
  );
  const inserted = await tx
    .insert(idempotencyKeys)
    .values({ userId, key, requestHash })
    .onConflictDoNothing()
    .returning({ key: idempotencyKeys.key });

  if (inserted.length === 0) {
    const [first] = await tx.select().from(idempotencyKeys).where(isThisKey);
    if (first?.requestHash !== requestHash) {
      throw new CodedException(409, 'IDEMPOTENCY_KEY_REUSED');
    }
    return first.response as T;
  }

  const response = await work();
  await tx.update(idempotencyKeys).set({ response }).where(isThisKey);
  return response;
}
