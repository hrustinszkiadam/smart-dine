import { z } from 'zod';
import { newOrderSchema, tabSchema } from './order.js';
import { venueSchema } from './restaurant.js';

/** The header in which a phone sends the token from the table's QR code. */
export const tableTokenHeader = 'x-table-token';

export const newTableSessionSchema = z.object({ tabId: z.uuid() });
export type NewTableSession = z.infer<typeof newTableSessionSchema>;

/** The token is shown only this once. The page to open is `/t/` and the token. */
export const tableTokenSchema = z.object({ token: z.string() });
export type TableToken = z.infer<typeof tableTokenSchema>;

/** What a phone at the table sees. */
export const tableSessionSchema = z.object({
  restaurant: venueSchema,
  table: z.string(),
  tab: tabSchema,
  canPayOnline: z.boolean(),
});
export type TableSession = z.infer<typeof tableSessionSchema>;

export const guestOrderSchema = newOrderSchema.omit({ tabId: true });
export type GuestOrder = z.infer<typeof guestOrderSchema>;
