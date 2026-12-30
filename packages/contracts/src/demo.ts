import { z } from 'zod';
import { pinSchema } from './employee.js';
import { locales } from './locale.js';

export const demoHours = 24;
/** How many demo restaurants may exist at once. */
export const maxDemos = 200;

export const demoSteps = ['booked', 'ordered', 'cooked'] as const;
export type DemoStep = (typeof demoSteps)[number];

export const demoSchema = z.object({
  restaurantId: z.uuid(),
  slug: z.string(),
  expiresAt: z.iso.datetime(),
  /** The table where the visitor sits, and the token of its QR code. */
  table: z.object({
    label: z.string(),
    token: z.string(),
    /** False once the visitor has closed its bill, which ends the token. */
    isOpen: z.boolean(),
  }),
  /** Not a secret here, so that visitors can try switching between them. */
  employees: z.array(z.object({ name: z.string(), pin: pinSchema })),
  /** What the visitor has done so far, read from the restaurant itself. */
  done: z.array(z.enum(demoSteps)),
});
export type Demo = z.infer<typeof demoSchema>;

export const currentDemoSchema = z.object({
  /** Null before the first visit and once the demo has expired. */
  demo: demoSchema.nullable(),
});
export type CurrentDemo = z.infer<typeof currentDemoSchema>;

export const newDemoSchema = z.object({ locale: z.enum(locales) });
export type NewDemo = z.infer<typeof newDemoSchema>;
