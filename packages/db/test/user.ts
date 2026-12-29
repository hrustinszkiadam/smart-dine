import type { Database } from '../src/index.js';
import { memberships, users } from '../src/schema/index.js';

export async function addUser(db: Database, name: string): Promise<string> {
  const [user] = await db
    .insert(users)
    .values({ name, email: `${name}@example.com` })
    .returning();
  return user!.id;
}

/** Somebody who may act for this restaurant. */
export async function addMember(db: Database, restaurantId: string) {
  const userId = await addUser(db, `member-${restaurantId}`);
  await db.insert(memberships).values({ userId, restaurantId, role: 'owner' });
  return { userId, restaurantId };
}
