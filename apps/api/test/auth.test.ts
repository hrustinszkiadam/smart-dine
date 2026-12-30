import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { schema } from '@smartdine/db';
import { eq } from 'drizzle-orm';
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
import { createClient } from './client.js';
import { createApp } from './create-app.js';
import { createTestDatabase, type TestDatabase } from './database.js';
import { appOrigin, testEnv } from './env.js';

const { accounts, sessions, users } = schema;

let app: INestApplication;
let database: TestDatabase;

beforeAll(async () => {
  database = await createTestDatabase();
  const env = testEnv({
    DATABASE_URL: database.url,
    GITHUB_CLIENT_ID: 'github-id',
    GITHUB_CLIENT_SECRET: 'github-secret',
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

function fakeGitHub(profile: { id: number; name: string; email: string }) {
  vi.stubGlobal('fetch', async (input: string | URL | Request) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url.includes('/access_token')) {
      return Response.json({
        access_token: 'secret-token',
        token_type: 'bearer',
        scope: 'user:email',
      });
    }
    if (url.endsWith('/emails')) {
      return Response.json([
        { email: profile.email, primary: true, verified: true },
      ]);
    }
    return Response.json({ ...profile, login: 'octocat', avatar_url: '' });
  });
}

describe('GET /me', () => {
  it('answers a visitor, and names the providers that have keys', async () => {
    const { status, body } = await createClient(app).get('/api/v1/me');
    expect(status).toBe(200);
    expect(body).toEqual({
      user: null,
      providers: ['github'],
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

describe('signing in with GitHub', () => {
  const callbackPath = '/me/reservations';

  async function signInWithGitHub(client: ReturnType<typeof createClient>) {
    const start = await client.post('/api/auth/sign-in/social', {
      provider: 'github',
      callbackURL: callbackPath,
    });
    const state = new URL(start.body.url).searchParams.get('state');
    return client.get(`/api/auth/callback/github?code=code&state=${state}`);
  }

  it('replaces the guest user and keeps no GitHub tokens', async () => {
    fakeGitHub({ id: 1, name: 'Kovács Anna', email: 'anna@example.com' });
    const client = createClient(app);
    const guestId = await client.signIn();

    const callback = await signInWithGitHub(client);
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

    await signInWithGitHub(createClient(app));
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

  it('returns to the site when the sign-in is no longer known', async () => {
    const callback = await createClient(app).get(
      '/api/auth/callback/github?code=code&state=unknown',
    );
    expect(callback.status).toBe(302);
    expect(callback.get('Location')).toMatch(
      /^http:\/\/localhost:3000\/me\/reservations\?error=/,
    );
  });

  it('never sends anyone to another site afterwards', async () => {
    const response = await createClient(app).post('/api/auth/sign-in/social', {
      provider: 'github',
      callbackURL: 'https://evil.example/',
    });
    expect(response.status).toBe(403);
  });
});
