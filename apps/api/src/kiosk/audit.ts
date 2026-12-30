import type { AuditAction } from '@smartdine/contracts';
import { schema, type Transaction } from '@smartdine/db';
import type { Actor } from '../auth/access.js';

/** Saved with the change itself, so neither exists without the other. */
export async function record(
  tx: Transaction,
  { restaurantId, userId, employee }: Actor,
  action: AuditAction,
  subjectId: string,
  details: Record<string, unknown> = {},
) {
  await tx.insert(schema.auditLog).values({
    restaurantId,
    userId,
    employeeId: employee?.id ?? null,
    action,
    subjectId,
    details,
  });
}
