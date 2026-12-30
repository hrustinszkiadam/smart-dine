import type { Locale } from '@smartdine/contracts';
import { z } from 'zod';

const url = (protocol: RegExp, expected: string) =>
  z.url({
    protocol,
    error: (issue) =>
      issue.input === undefined ? 'is missing' : `must be ${expected}`,
  });

const optionalSecret = z.string().min(1).optional();

const envSchema = z
  .object({
    DATABASE_URL: url(/^postgres(ql)?$/, 'a PostgreSQL URL'),
    REDIS_URL: url(/^rediss?$/, 'a Redis URL'),
    APP_URL: url(/^https?$/, 'an HTTP URL'),
    BETTER_AUTH_SECRET: z
      .string('is missing')
      .min(32, 'must have at least 32 characters'),
    GOOGLE_CLIENT_ID: optionalSecret,
    GOOGLE_CLIENT_SECRET: optionalSecret,
    CRON_SECRET: optionalSecret,
    PORT: z.coerce
      .number('must be a port number')
      .int('must be a port number')
      .min(1, 'must be a port number')
      .max(65535, 'must be a port number')
      .default(4000),
    VERCEL_ENV: z
      .enum(['production', 'preview', 'development'], {
        error: 'must be production, preview or development',
      })
      .optional(),
    VERCEL_GIT_COMMIT_REF: z.string().optional(),
    VERCEL_URL: z.string().optional(),
    VERCEL_BRANCH_URL: z.string().optional(),
    STRIPE_SECRET_KEY: z
      .string()
      .regex(/^[sr]k_test_/, 'must be a test mode key, not a live one')
      .optional(),
    STRIPE_WEBHOOK_SECRET: optionalSecret,
    STRIPE_API_URL: url(/^https?$/, 'an HTTP URL').optional(),
    RESEND_API_KEY: optionalSecret,
    RESEND_API_URL: url(/^https?$/, 'an HTTP URL').default(
      'https://api.resend.com',
    ),
  })
  .refine((env) => env.CRON_SECRET || env.VERCEL_ENV !== 'production', {
    path: ['CRON_SECRET'],
    error: 'is missing, so personal details would never be removed',
  });

export type Env = z.infer<typeof envSchema>;

export const ENV = Symbol('ENV');

/** The site's own addresses, the main one first. APP_URL can't name a preview's domains. */
export function siteOrigins(env: Env): [string, ...string[]] {
  const origin = new URL(env.APP_URL).origin;
  if (env.VERCEL_ENV !== 'preview') return [origin];
  const [first, ...rest] = [env.VERCEL_BRANCH_URL, env.VERCEL_URL].flatMap(
    (host) => (host ? [`https://${host}`] : []),
  );
  return first ? [first, ...rest] : [origin];
}

/** An address for emails and for the way back from Stripe. English has no prefix. */
export const pageUrl = (env: Env, locale: Locale, path: string) =>
  `${siteOrigins(env)[0]}${locale === 'en' ? '' : `/${locale}`}${path}`;

/** Previews share one Redis with production, so every key and channel starts with this. */
export function redisPrefix(env: Env): string {
  return env.VERCEL_ENV === 'preview'
    ? `preview:${env.VERCEL_GIT_COMMIT_REF ?? 'cli'}`
    : (env.VERCEL_ENV ?? 'local');
}

export function parseEnv(source: Record<string, string | undefined>): Env {
  // An empty line in .env means the variable is not set.
  const set = Object.fromEntries(
    Object.entries(source).filter(([, value]) => value !== ''),
  );
  const result = envSchema.safeParse(set);
  if (result.success) return result.data;

  const problems = result.error.issues.map(
    (issue) => `  ${issue.path.join('.')} ${issue.message}`,
  );
  throw new Error(`Invalid environment:\n${problems.join('\n')}`);
}
