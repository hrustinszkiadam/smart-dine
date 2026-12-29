import { z } from 'zod';
import type { Locale } from './locale.js';

const text = z.string().min(1);

/** The text in the restaurant's main language is always there. The other one may be missing. */
export const translatedSchema = z
  .object({ en: text.optional(), hu: text.optional() })
  .refine((value) => value.en || value.hu);
export type Translated = z.infer<typeof translatedSchema>;

/** The locale tells the page when a text needs its own `lang`. */
export function translate(
  value: Translated,
  locale: Locale,
): { text: string; locale: Locale } {
  const other = locale === 'en' ? 'hu' : 'en';
  const own = value[locale];
  return own
    ? { text: own, locale }
    : { text: value[other] ?? '', locale: other };
}
