import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { ManagedRestaurantList, Publication } from '@smartdine/contracts';
import { type Database, schema, withTenant } from '@smartdine/db';
import { and, asc, eq, ne } from 'drizzle-orm';
import type { UserTenant } from '../auth/access.js';
import { DATABASE } from '../common/database.module.js';

const { auditLog, restaurants } = schema;

@Injectable()
export class AdminService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  list(tenant: UserTenant): Promise<ManagedRestaurantList> {
    return withTenant(this.db, tenant, async (tx) => ({
      items: await tx
        .select({
          id: restaurants.id,
          slug: restaurants.slug,
          name: restaurants.name,
          city: restaurants.city,
          isPublished: restaurants.isPublished,
        })
        .from(restaurants)
        .orderBy(asc(restaurants.name), asc(restaurants.id)),
    }));
  }

  async publish(tenant: UserTenant, id: string, { isPublished }: Publication) {
    await withTenant(this.db, tenant, async (tx) => {
      const [found] = await tx
        .select({ id: restaurants.id })
        .from(restaurants)
        .where(eq(restaurants.id, id));
      if (!found) throw new NotFoundException();
      const changed = await tx
        .update(restaurants)
        .set({ isPublished })
        .where(
          and(eq(restaurants.id, id), ne(restaurants.isPublished, isPublished)),
        )
        .returning({ id: restaurants.id });
      if (changed.length === 0) return;
      await tx.insert(auditLog).values({
        restaurantId: id,
        userId: tenant.userId,
        action: isPublished ? 'restaurant.published' : 'restaurant.hidden',
        subjectId: id,
      });
    });
  }
}
