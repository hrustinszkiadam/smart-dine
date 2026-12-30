import { randomInt } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { appOrigin } from './env.js';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

/** A browser of its own: it has its own address and keeps its own cookies. */
export function createClient(app: INestApplication) {
  const agent = request.agent(app.getHttpServer());
  const ip = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;
  const send = (method: Method, path: string) =>
    agent[method](path).set('x-forwarded-for', ip).set('origin', appOrigin);
  const client = {
    get: (path: string) => send('get', path),
    post: (path: string, body: object = {}) => send('post', path).send(body),
    put: (path: string, body: object = {}) => send('put', path).send(body),
    patch: (path: string, body: object = {}) => send('patch', path).send(body),
    delete: (path: string) => send('delete', path),
    /** Returns the id of the new user. */
    signIn: async (): Promise<string> => {
      const { body } = await client.post('/api/auth/sign-in/anonymous');
      return body.user.id;
    },
  };
  return client;
}
export type Client = ReturnType<typeof createClient>;
