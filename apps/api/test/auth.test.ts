import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { schema } from '@smartdine/db';
import { eq, inArray } from 'drizzle-orm';
import request from 'supertest';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { type Client, createClient } from './client.js';
import { createApp } from './create-app.js';
import { createTestDatabase, type TestDatabase } from './database.js';
import { appOrigin, testEnv } from './env.js';

const { accounts, sessions, users } = schema;

let app: INestApplication;
let database: TestDatabase;

async function openDemo(client: Client) {
  await client.signIn();
  const { body } = await client.post('/api/v1/demo', { locale: 'en' });
  return body.demo.slug as string;
}

beforeAll(async () => {
  database = await createTestDatabase();
  const env = testEnv({
    DATABASE_URL: database.url,
    GOOGLE_CLIENT_ID: 'google-id',
    GOOGLE_CLIENT_SECRET: 'google-secret',
  });
  app = await createApp(env);
  await app.init();
});
afterAll(async () => {
  await app.close();
  await database.close();
});
afterEach(() => vi.unstubAllGlobals());

const signInAtOneAddress = () =>
  request(app.getHttpServer())
    .post('/api/auth/sign-in/anonymous')
    .set('x-forwarded-for', '10.99.99.99')
    .set('origin', appOrigin)
    .send({});

const encode = (part: object) =>
  Buffer.from(JSON.stringify(part)).toString('base64url');

function fakeGoogle(profile: { sub: string; name: string; email: string }) {
  const idToken = [
    encode({ alg: 'RS256' }),
    encode({ ...profile, email_verified: true }),
    'signature',
  ].join('.');
  vi.stubGlobal('fetch', async () =>
    Response.json({
      access_token: 'secret-token',
      token_type: 'Bearer',
      id_token: idToken,
    }),
  );
}

describe('GET /me', () => {
  it('answers a visitor, and names the providers that have keys', async () => {
    const { status, body } = await createClient(app).get('/api/v1/me');
    expect(status).toBe(200);
    expect(body).toEqual({
      user: null,
      providers: ['google'],
      memberships: [],
    });
  });

  it('describes a guest without an account', async () => {
    const client = createClient(app);
    const id = await client.signIn();
    const { body } = await client.get('/api/v1/me');
    expect(body.user).toMatchObject({ id, isAnonymous: true });
  });
});

describe('a session', () => {
  it('lives in a cookie that scripts and other sites cannot use', async () => {
    const response = await createClient(app).post(
      '/api/auth/sign-in/anonymous',
    );
    const [cookie] = response.get('Set-Cookie')!;
    expect(cookie).toMatch(/^smartdine\.session_token=/);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Max-Age=2592000');
  });

  it('only travels over HTTPS when the site uses it', async () => {
    const secure = await createApp(
      testEnv({ DATABASE_URL: database.url, APP_URL: 'https://example.com' }),
    );
    await secure.init();
    const response = await request(secure.getHttpServer())
      .post('/api/auth/sign-in/anonymous')
      .set('origin', 'https://example.com')
      .send({});
    await secure.close();
    expect(response.get('Set-Cookie')![0]).toMatch(
      /^__Secure-smartdine\.session_token=.*; Secure/,
    );
  });

  it('is stored without the address or the browser', async () => {
    const userId = await createClient(app).signIn();
    const [session] = await database.db
      .select()
      .from(sessions)
      .where(eq(sessions.userId, userId));
    expect(session).toMatchObject({ ipAddress: null, userAgent: null });
  });

  it('ends when it expires or on signing out', async () => {
    const client = createClient(app);
    const userId = await client.signIn();
    await database.db
      .update(sessions)
      .set({ expiresAt: new Date(0) })
      .where(eq(sessions.userId, userId));
    const expired = await client.get('/api/v1/me');
    expect(expired.body.user).toBeNull();
    expect(expired.get('Set-Cookie')).toContainEqual(
      expect.stringMatching(/^smartdine\.session_token=; Max-Age=0/),
    );

    await client.signIn();
    expect((await client.get('/api/v1/me')).body.user).not.toBeNull();
    expect((await client.post('/api/auth/sign-out')).status).toBe(200);
    expect((await client.get('/api/v1/me')).body.user).toBeNull();
  });

  it('can end together with the account', async () => {
    const client = createClient(app);
    const userId = await client.signIn();
    expect((await client.post('/api/auth/delete-user')).status).toBe(200);
    expect(
      await database.db.select().from(users).where(eq(users.id, userId)),
    ).toEqual([]);
    expect((await client.get('/api/v1/me')).body.user).toBeNull();
  });
});

it.each([
  ['get', '/get-session'],
  ['get', '/list-sessions'],
  ['get', '/list-accounts'],
  ['get', '/ok'],
  ['get', '/error'],
  ['post', '/sign-up/email'],
  ['post', '/sign-in/email'],
  ['post', '/update-user'],
  ['post', '/link-social'],
  ['post', '/get-access-token'],
  ['post', '/delete-anonymous-user'],
  ['post', '/sign-in/anonymous/'],
] as const)('hides the Better Auth route %s %s', async (method, path) => {
  const client = createClient(app);
  await client.signIn();
  const response = await client[method](`/api/auth${path}`);
  expect(response.status).toBe(404);
  expect(response.body.code).toBe('NOT_FOUND');
});

it('refuses to sign out for another site', async () => {
  const client = createClient(app);
  await client.signIn();
  const response = await client
    .post('/api/auth/sign-out')
    .set('origin', 'https://evil.example');
  expect(response.status).toBe(403);
  expect((await client.get('/api/v1/me')).body.user).not.toBeNull();
});

it('slows down someone who keeps signing in', async () => {
  const statuses = [];
  for (let attempt = 0; attempt < 11; attempt++) {
    statuses.push((await signInAtOneAddress()).status);
  }
  expect(statuses).toEqual([...Array<number>(10).fill(200), 429]);
});

describe('signing in with Google', () => {
  const callbackPath = '/me/reservations';

  async function signInWithGoogle(client: ReturnType<typeof createClient>) {
    const start = await client.post('/api/auth/sign-in/social', {
      provider: 'google',
      callbackURL: callbackPath,
    });
    const state = new URL(start.body.url).searchParams.get('state');
    return client.get(`/api/auth/callback/google?code=code&state=${state}`);
  }

  it('replaces the guest user and keeps no Google tokens', async () => {
    fakeGoogle({ sub: '1', name: 'Kovács Anna', email: 'anna@example.com' });
    const client = createClient(app);
    const guestId = await client.signIn();

    const callback = await signInWithGoogle(client);
    expect(callback.status).toBe(302);
    expect(callback.get('Location')).toMatch(/\/me\/reservations$/);

    const { user } = (await client.get('/api/v1/me')).body;
    expect(user).toMatchObject({
      name: 'Kovács Anna',
      email: 'anna@example.com',
      isAnonymous: false,
    });
    expect(
      await database.db.select().from(users).where(eq(users.id, guestId)),
    ).toEqual([]);

    await signInWithGoogle(createClient(app));
    const linked = await database.db
      .select()
      .from(accounts)
      .where(eq(accounts.userId, user.id));
    expect(linked).toHaveLength(1);
    expect(linked[0]).toMatchObject({
      accessToken: null,
      refreshToken: null,
      idToken: null,
    });
  });

  it('takes the demo along, in place of an older one', async () => {
    fakeGoogle({ sub: '7', name: 'Nagy Pál', email: 'pal@example.com' });
    const others = await openDemo(createClient(app));
    const first = createClient(app);
    const replaced = await openDemo(first);
    await signInWithGoogle(first);
    const second = createClient(app);
    const slug = await openDemo(second);
    await signInWithGoogle(second);

    const { body } = await second.get('/api/v1/demo').expect(200);
    expect(body.demo.slug).toBe(slug);
    const { restaurants } = schema;
    const left = await database.db
      .select({ slug: restaurants.slug })
      .from(restaurants)
      .where(inArray(restaurants.slug, [others, replaced, slug]));
    expect(left.map((demo) => demo.slug).toSorted()).toEqual(
      [others, slug].toSorted(),
    );
  });

  it('keeps the running demo when the guest has an expired one', async () => {
    fakeGoogle({ sub: '8', name: 'Kiss Éva', email: 'eva@example.com' });
    const first = createClient(app);
    const running = await openDemo(first);
    await signInWithGoogle(first);
    const second = createClient(app);
    const expired = await openDemo(second);
    await database.db
      .update(schema.restaurants)
      .set({ demoExpiresAt: new Date(Date.now() - 1000) })
      .where(eq(schema.restaurants.slug, expired));
    await signInWithGoogle(second);
    const { body } = await second.get('/api/v1/demo').expect(200);
    expect(body.demo.slug).toBe(running);
  });

  it('returns to the site when the sign-in is no longer known', async () => {
    const callback = await createClient(app).get(
      '/api/auth/callback/google?code=code&state=unknown',
    );
    expect(callback.status).toBe(302);
    expect(callback.get('Location')).toMatch(
      /^http:\/\/localhost:3000\/me\/reservations\?error=/,
    );
  });

  it('never sends anyone to another site afterwards', async () => {
    const response = await createClient(app).post('/api/auth/sign-in/social', {
      provider: 'google',
      callbackURL: 'https://evil.example/',
    });
    expect(response.status).toBe(403);
  });
});
