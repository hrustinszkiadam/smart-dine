import { NotFoundException } from '@nestjs/common';
import { schema, type Transaction } from '@smartdine/db';
import { eq } from 'drizzle-orm';
import { readHours } from './hours.js';

const { restaurants } = schema;

export async function readSchedule(tx: Transaction, restaurantId: string) {
  const [restaurant] = await tx
    .select({ id: restaurants.id, timeZone: restaurants.timeZone })
    .from(restaurants)
    .where(eq(restaurants.id, restaurantId));
  if (!restaurant) throw new NotFoundException();
  const hours = await readHours(tx, restaurant);
  return { timeZone: restaurant.timeZone, ...hours };
}
