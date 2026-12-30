import { z } from 'zod';
import { moneySchema } from './money.js';
import { venueSchema } from './restaurant.js';
import type { Transitions } from './transitions.js';
import { translatedSchema } from './translated.js';

export const tabStatuses = ['open', 'paying', 'closed'] as const;
export const tabStatusSchema = z.enum(tabStatuses);
export type TabStatus = z.infer<typeof tabStatusSchema>;

export const tabTransitions: Transitions<TabStatus> = {
  open: ['paying', 'closed'],
  paying: ['open', 'closed'],
  closed: [],
};

export const paymentMethods = ['cash', 'card', 'online'] as const;
export type PaymentMethod = (typeof paymentMethods)[number];

export const ticketSources = ['staff', 'guest'] as const;
export type TicketSource = (typeof ticketSources)[number];

export const ticketItemStatuses = [
  'queued',
  'preparing',
  'ready',
  'served',
  'voided',
] as const;
export const ticketItemStatusSchema = z.enum(ticketItemStatuses);
export type TicketItemStatus = z.infer<typeof ticketItemStatusSchema>;

export const ticketItemTransitions: Transitions<TicketItemStatus> = {
  queued: ['preparing', 'voided'],
  // One step back is how the kitchen undoes a wrong press
  preparing: ['ready', 'queued', 'voided'],
  ready: ['served', 'preparing'],
  served: ['ready'],
  voided: [],
};

/** A ticket moves as a whole, so voided items aside, its items share one status. */
export const ticketStatusSchema = ticketItemStatusSchema.exclude(['voided']);
export type TicketStatus = z.infer<typeof ticketStatusSchema>;

const moment = z.iso.datetime();

export const orderedItemSchema = z.object({
  id: z.uuid(),
  name: translatedSchema,
  quantity: z.number().int(),
  note: z.string(),
  hasAllergy: z.boolean(),
  status: ticketItemStatusSchema,
});
export type OrderedItem = z.infer<typeof orderedItemSchema>;

export const billItemSchema = orderedItemSchema.extend({
  /** For one. */
  price: moneySchema,
  round: z.number().int(),
});
export type BillItem = z.infer<typeof billItemSchema>;

export const tabSchema = z.object({
  id: z.uuid(),
  status: tabStatusSchema,
  openedAt: moment,
  /** Only while the status is `paying`. */
  payingSince: moment.nullable(),
  items: z.array(billItemSchema),
  /** Without the voided items. */
  total: moneySchema,
  /** What the guests have already paid with their reservation. */
  deposit: moneySchema.nullable(),
  /** The total without the deposit. */
  due: moneySchema,
  /** A guest is paying on their phone, so nobody else can settle the bill. */
  isPayingOnline: z.boolean(),
});
export type Tab = z.infer<typeof tabSchema>;

export const kitchenTicketSchema = z.object({
  id: z.uuid(),
  table: z.string(),
  round: z.number().int(),
  status: ticketStatusSchema,
  /** Goes up with every change. */
  version: z.number().int(),
  orderedAt: moment,
  items: z.array(orderedItemSchema),
});
export type KitchenTicket = z.infer<typeof kitchenTicketSchema>;

export const kitchenSchema = z.object({
  restaurant: venueSchema,
  /** Oldest first, without those that were served. */
  tickets: z.array(kitchenTicketSchema),
  lastOrderAt: moment.nullable(),
});
export type Kitchen = z.infer<typeof kitchenSchema>;

export const newOrderSchema = z.object({
  tabId: z.uuid(),
  items: z
    .array(
      z.object({
        menuItemId: z.uuid(),
        quantity: z.number().int().min(1).max(50),
        note: z.string().trim().max(200).default(''),
        hasAllergy: z.boolean().default(false),
      }),
    )
    .min(1)
    .max(50),
});
export type NewOrder = z.infer<typeof newOrderSchema>;

export const placedOrderSchema = z.object({
  ticketId: z.uuid(),
  round: z.number().int(),
});
export type PlacedOrder = z.infer<typeof placedOrderSchema>;

export const ticketMoveSchema = z.object({
  status: ticketStatusSchema,
  /** The version on the screen. A press on an outdated ticket changes nothing. */
  version: z.number().int(),
});
export type TicketMove = z.infer<typeof ticketMoveSchema>;

export const ticketVersionSchema = z.object({ version: z.number().int() });
export type TicketVersion = z.infer<typeof ticketVersionSchema>;

export const ticketItemChangeSchema = z.object({
  status: z.literal('voided'),
});

export const tabChangeSchema = z.object({
  status: tabStatusSchema.exclude(['closed']),
});
export type TabChange = z.infer<typeof tabChangeSchema>;

export const tabCloseSchema = z.object({
  /** Left out when nothing is due. */
  paidWith: z.enum(paymentMethods).exclude(['online']).optional(),
  /** The total on the screen, so that nobody closes a bill they haven't seen. */
  total: z.number().int().min(0),
});
export type TabClose = z.infer<typeof tabCloseSchema>;
