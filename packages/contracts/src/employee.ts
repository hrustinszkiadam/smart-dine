import { z } from 'zod';

export const pinSchema = z.string().regex(/^\d{4}$/);

export const employeeSchema = z.object({ id: z.uuid(), name: z.string() });
export type Employee = z.infer<typeof employeeSchema>;

export const newEmployeeSchema = z.object({
  name: z.string().trim().min(2).max(100),
  pin: pinSchema,
});
export type NewEmployee = z.infer<typeof newEmployeeSchema>;

export const unlockSchema = z.object({ pin: pinSchema });
export type Unlock = z.infer<typeof unlockSchema>;

export const kioskSchema = z.object({
  /** Null while the kiosk is locked. */
  employee: employeeSchema.nullable(),
});
export type Kiosk = z.infer<typeof kioskSchema>;

export const auditActions = [
  'employee.added',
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
export type AuditAction = (typeof auditActions)[number];
