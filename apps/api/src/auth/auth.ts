import type { SignInProvider } from '@smartdine/contracts';
import { type Database, schema } from '@smartdine/db';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { anonymous } from 'better-auth/plugins/anonymous';
import { eq } from 'drizzle-orm';
import type { RateLimiter } from '../common/rate-limiter.js';
import { type Env, siteOrigins } from '../config/env.js';

const signInLimit = { window: 60, max: 10 };

/** The only Better Auth routes that are reachable. The rest answer 404. */
export const authRoutes = [
  '/sign-in/anonymous',
  '/sign-in/social',
  '/callback/google',
  '/callback/github',
  '/sign-out',
  '/delete-user',
];

export type Auth = ReturnType<typeof createAuth>;

export function signInProvidersOf(env: Env) {
  const keys = {
    google: [env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET],
    github: [env.GITHUB_CLIENT_ID, env.GITHUB_CLIENT_SECRET],
  } satisfies Record<SignInProvider, unknown>;
  const providers: Partial<
    Record<SignInProvider, { clientId: string; clientSecret: string }>
  > = {};
  for (const name of ['google', 'github'] as const) {
    const [clientId, clientSecret] = keys[name];
    if (clientId && clientSecret) providers[name] = { clientId, clientSecret };
  }
  return providers;
}

export function createAuth(env: Env, db: Database, rateLimiter: RateLimiter) {
  const origins = siteOrigins(env);

  return betterAuth({
    appName: 'SmartDine',
    baseURL: origins[0],
    basePath: '/api/auth',
    trustedOrigins: origins,
    secret: env.BETTER_AUTH_SECRET,
    telemetry: { enabled: false },
    database: drizzleAdapter(db, { provider: 'pg', schema, usePlural: true }),
    socialProviders: signInProvidersOf(env),
    session: {
      expiresIn: 30 * 24 * 60 * 60,
      disableSessionRefresh: true,
      // Deleting an account must work without signing in again
      freshAge: 0,
    },
    user: { deleteUser: { enabled: true } },
    account: { updateAccountOnSignIn: false },
    databaseHooks: {
      session: {
        create: {
          before: async (session) => ({
            data: { ...session, ipAddress: null, userAgent: null },
          }),
        },
      },
      account: {
        create: {
          // Only the identity is needed, so nothing that opens the person's Google or GitHub is kept
          before: async (account) => ({
            data: {
              ...account,
              accessToken: null,
              refreshToken: null,
              idToken: null,
            },
          }),
        },
      },
    },
    rateLimit: {
      enabled: true,
      customRules: {
        '/sign-in/*': signInLimit,
        '/callback/*': signInLimit,
      },
      customStorage: {
        consume: async (key, { window, max }) => {
          const wait = await rateLimiter.consume(`auth:${key}`, {
            max,
            seconds: window,
          });
          return { allowed: wait === null, retryAfter: wait };
        },
      },
    },
    advanced: {
      cookiePrefix: 'smartdine',
      useSecureCookies: origins[0].startsWith('https:'),
      database: { generateId: 'uuid' },
      // Better Auth would otherwise turn these checks off in tests
      disableOriginCheck: false,
      disableCSRFCheck: false,
    },
    plugins: [
      anonymous({
        onLinkAccount: async ({ anonymousUser, newUser }) => {
          await db
            .update(schema.reservations)
            .set({ userId: newUser.user.id })
            .where(eq(schema.reservations.userId, anonymousUser.user.id));
        },
      }),
    ],
  });
}
