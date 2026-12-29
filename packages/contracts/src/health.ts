import { z } from 'zod';

export const healthSchema = z.object({ status: z.literal('ok') });
export type Health = z.infer<typeof healthSchema>;

const checkSchema = z.enum(['up', 'down']);

export const readinessSchema = z.object({
  status: z.enum(['ready', 'unavailable']),
  checks: z.object({ database: checkSchema, redis: checkSchema }),
});
export type Readiness = z.infer<typeof readinessSchema>;
