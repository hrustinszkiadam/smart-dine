import { z } from 'zod';

const text = z.string().min(1);

/** The text in the restaurant's main language is always there. The other one may be missing. */
export const translatedSchema = z
  .object({ en: text.optional(), hu: text.optional() })
  .refine((value) => value.en || value.hu);
export type Translated = z.infer<typeof translatedSchema>;
