import { z } from 'zod';

export const pinSchema = z.string().regex(/^\d{4}$/);

export const employeeSchema = z.object({ id: z.uuid(), name: z.string() });
export type Employee = z.infer<typeof employeeSchema>;

export const newEmployeeSchema = z.object({
  name: z.string().trim().min(2).max(100),
  pin: pinSchema,
});
export type NewEmployee = z.infer<typeof newEmployeeSchema>;

export const employeeChangeSchema = newEmployeeSchema
  .partial()
  .refine(({ name, pin }) => name !== undefined || pin !== undefined);
export type EmployeeChange = z.infer<typeof employeeChangeSchema>;

export const employeeListSchema = z.object({ items: z.array(employeeSchema) });
export type EmployeeList = z.infer<typeof employeeListSchema>;

export const unlockSchema = z.object({ pin: pinSchema });
export type Unlock = z.infer<typeof unlockSchema>;

export const kioskSchema = z.object({
  /** Null while the kiosk is locked. */
  employee: employeeSchema.nullable(),
});
export type Kiosk = z.infer<typeof kioskSchema>;
