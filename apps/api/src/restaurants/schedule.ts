import { NotFoundException } from '@nestjs/common';
import { schema, type Transaction } from '@smartdine/db';
import { and, eq, inArray, or, sql } from 'drizzle-orm';
import { readHours } from './hours.js';

const { memberships, restaurants } = schema;

/** Guests who have been there can still read a hidden restaurant, but not reserve again. */
export async function readSchedule(tx: Transaction, restaurantId: string) {
  const [restaurant] = await tx
    .select({ id: restaurants.id, timeZone: restaurants.timeZone })
    .from(restaurants)
    .where(
      and(
        eq(restaurants.id, restaurantId),
        or(
          eq(restaurants.isPublished, true),
          inArray(
            restaurants.id,
            tx
              .select({ id: memberships.restaurantId })
              .from(memberships)
              .where(eq(memberships.userId, sql`app_user_id()`)),
          ),
        ),
      ),
    );
  if (!restaurant) throw new NotFoundException();
  const hours = await readHours(tx, restaurant);
  return { timeZone: restaurant.timeZone, ...hours };
}
