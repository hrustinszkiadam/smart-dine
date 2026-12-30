import { z } from 'zod';
import { currencySchema } from './money.js';
import { translatedSchema } from './translated.js';

/** What staff do at the kiosk. */
export const serviceActions = [
  'kiosk.unlocked',
  'reservation.seated',
  'reservation.no_show',
  'walk_in.seated',
  'table_code.created',
  'order.placed',
  'ticket.moved',
  'item.voided',
  'tab.changed',
  'tab.closed',
  'payment.canceled',
] as const;

/** What an owner changes about the restaurant. */
export const settingsActions = [
  'employee.added',
  'employee.renamed',
  'employee.pin_replaced',
  'employee.deactivated',
  'account.added',
  'account.removed',
  'menu.category_added',
  'menu.category_renamed',
  'menu.category_removed',
  'menu.item_added',
  'menu.item_changed',
  'menu.item_removed',
  'menu.reordered',
  'hours.changed',
  'closure.added',
  'closure.removed',
  'floor_plan.changed',
  'restaurant.published',
  'restaurant.hidden',
] as const;

export const auditActions = [...serviceActions, ...settingsActions] as const;
export const auditActionSchema = z.enum(auditActions);
export type AuditAction = z.infer<typeof auditActionSchema>;

const itemStateSchema = z.object({
  price: z.number().int().optional(),
  isAvailable: z.boolean().optional(),
  name: translatedSchema.optional(),
});

/** Never holds anything about a guest. */
export const auditDetailsSchema = z.object({
  /** Of an employee, a category or a dish, as it was called afterward. */
  name: z.union([z.string(), translatedSchema]).optional(),
  previousName: z.union([z.string(), translatedSchema]).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  partySize: z.number().int().optional(),
  paidWith: z.string().optional(),
  total: z.number().int().optional(),
  currency: currencySchema.optional(),
  date: z.iso.date().optional(),
  role: z.string().optional(),
  /** The parts of a dish that changed, and the values that are short enough to show. */
  fields: z.array(z.string()).optional(),
  before: itemStateSchema.optional(),
  after: itemStateSchema.optional(),
  /** Labels of tables. */
  added: z.array(z.string()).optional(),
  changed: z.array(z.string()).optional(),
  removed: z.array(z.string()).optional(),
});
export type AuditDetails = z.infer<typeof auditDetailsSchema>;

export const auditEntrySchema = z.object({
  id: z.uuid(),
  action: auditActionSchema,
  createdAt: z.iso.datetime(),
  /** Who had entered their PIN. */
  employee: z.string().nullable(),
  /** The account on the device. Null once it has left the restaurant or was deleted. */
  account: z.string().nullable(),
  /** The label of the table it was about. */
  table: z.string().nullable(),
  details: auditDetailsSchema,
});
export type AuditEntry = z.infer<typeof auditEntrySchema>;

export const auditQuerySchema = z.object({
  about: z.enum(['service', 'settings']).optional(),
  /** The id of the last entry on the previous page. */
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(50),
});
export type AuditQuery = z.infer<typeof auditQuerySchema>;

export const auditLogSchema = z.object({
  items: z.array(auditEntrySchema),
  nextCursor: z.uuid().nullable(),
});
export type AuditLog = z.infer<typeof auditLogSchema>;
