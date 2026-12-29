import { z } from 'zod';

const url = (protocol: RegExp, expected: string) =>
  z.url({
    protocol,
    error: (issue) =>
      issue.input === undefined ? 'is missing' : `must be ${expected}`,
  });

const envSchema = z.object({
  DATABASE_URL: url(/^postgres(ql)?$/, 'a PostgreSQL URL'),
  REDIS_URL: url(/^rediss?$/, 'a Redis URL'),
  APP_URL: url(/^https?$/, 'an HTTP URL'),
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
  STRIPE_SECRET_KEY: z
    .string()
    .refine((key) => !key.startsWith('sk_live_'), {
      error: 'must be a test mode key, not a live one',
    })
    .optional(),
});

export type Env = z.infer<typeof envSchema>;

export const ENV = Symbol('ENV');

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
