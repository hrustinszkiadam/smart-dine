import type { MemberRole } from '@smartdine/contracts';
import { type Database, schema, withTenant } from '@smartdine/db';
import { and, eq, sql } from 'drizzle-orm';

const { memberships } = schema;

export function roleAt(
  db: Database,
  userId: string,
  restaurantId: string,
): Promise<MemberRole | undefined> {
  return withTenant(db, { userId, restaurantId }, async (tx) => {
    const [membership] = await tx
      .select({ role: memberships.role })
      .from(memberships)
      .where(
        and(
          eq(memberships.userId, userId),
          eq(memberships.restaurantId, restaurantId),
        ),
      );
    return membership?.role;
  });
}

export async function isAdmin(db: Database, userId: string): Promise<boolean> {
  const { rows } = await withTenant(db, { userId, restaurantId: null }, (tx) =>
    tx.execute<{ admin: boolean }>(sql`SELECT app_is_admin() AS admin`),
  );
  return rows[0]!.admin;
}
