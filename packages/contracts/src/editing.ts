import { z } from 'zod';
import { calendarDateSchema } from './calendar-date.js';
import { floorTableSchema, type Room } from './floor.js';
import { haveOverlap } from './opening-hours.js';
import {
  allergenSchema,
  closureSchema,
  openingPeriodSchema,
} from './restaurant.js';
import { memberRoleSchema } from './user.js';

const translatedText = (max: number) => {
  const text = z.string().trim().min(1).max(max).optional();
  return z
    .object({ en: text, hu: text })
    .refine((value) => value.en ?? value.hu);
};

export const createdSchema = z.object({ id: z.uuid() });
export type Created = z.infer<typeof createdSchema>;

export const categoryInputSchema = z.object({ name: translatedText(60) });
export type CategoryInput = z.infer<typeof categoryInputSchema>;

export const itemInputSchema = z.object({
  name: translatedText(120),
  description: translatedText(500).nullable(),
  /** In the smallest unit of the restaurant's currency. */
  price: z.number().int().min(0).max(100_000_000),
  allergens: z.array(allergenSchema).max(14),
  /** The address of one of the `dishPhotos`. */
  photo: z.string().max(200).nullable(),
  isAvailable: z.boolean(),
});
export type ItemInput = z.infer<typeof itemInputSchema>;

export const newItemSchema = itemInputSchema.extend({ categoryId: z.uuid() });
export type NewItem = z.infer<typeof newItemSchema>;

export const itemChangeSchema = itemInputSchema.partial();
export type ItemChange = z.infer<typeof itemChangeSchema>;

/** The whole menu in its new order. A dish may also move to another category. */
export const menuOrderSchema = z.object({
  categories: z
    .array(z.object({ id: z.uuid(), itemIds: z.array(z.uuid()).max(500) }))
    .max(100),
});
export type MenuOrder = z.infer<typeof menuOrderSchema>;

export const openingHoursInputSchema = z.object({
  openingHours: z
    .array(openingPeriodSchema)
    .max(28)
    .refine((periods) => !haveOverlap(periods)),
});
export type OpeningHoursInput = z.infer<typeof openingHoursInputSchema>;

export const closureInputSchema = closureSchema.extend({
  date: calendarDateSchema,
  reason: translatedText(120).nullable(),
});
export type ClosureInput = z.infer<typeof closureInputSchema>;

export const addedClosureSchema = z.object({
  /** Reservations of that evening, also ones that a guest is still confirming. They stay as they are. */
  reservations: z.number().int(),
});
export type AddedClosure = z.infer<typeof addedClosureSchema>;

const side = z.number().int().min(40).max(1000);
const newTableSchema = floorTableSchema.omit({ id: true }).extend({
  label: z.string().trim().min(1).max(8),
  width: side,
  height: side,
});
export const floorPlanChangeSchema = z.object({
  added: z.array(newTableSchema).max(200),
  changed: z.array(newTableSchema.extend({ id: z.uuid() })).max(200),
  removed: z.array(z.uuid()).max(200),
});
export type FloorPlanChange = z.infer<typeof floorPlanChangeSchema>;

export function isInsideRoom(
  { outline }: Pick<Room, 'outline'>,
  { x, y }: { x: number; y: number },
): boolean {
  let isInside = false;
  outline.forEach((a, index) => {
    const b = outline[(index + 1) % outline.length]!;
    if (
      a.y > y !== b.y > y &&
      x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)
    )
      isInside = !isInside;
  });
  return isInside;
}

export const memberSchema = z.object({
  userId: z.uuid(),
  name: z.string(),
  email: z.string(),
  role: memberRoleSchema,
});
export type Member = z.infer<typeof memberSchema>;

export const memberListSchema = z.object({ items: z.array(memberSchema) });
export type MemberList = z.infer<typeof memberListSchema>;

export const newMemberSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  role: memberRoleSchema,
});
export type NewMember = z.infer<typeof newMemberSchema>;

export const managedRestaurantSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  city: z.string(),
  isPublished: z.boolean(),
});
export type ManagedRestaurant = z.infer<typeof managedRestaurantSchema>;

export const managedRestaurantListSchema = z.object({
  items: z.array(managedRestaurantSchema),
});
export type ManagedRestaurantList = z.infer<typeof managedRestaurantListSchema>;

export const publicationSchema = z.object({ isPublished: z.boolean() });
export type Publication = z.infer<typeof publicationSchema>;
