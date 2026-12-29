import 'reflect-metadata';
import type { AddressInfo } from 'node:net';
import { setTimeout } from 'node:timers/promises';
import type { INestApplication } from '@nestjs/common';
import { io, type Socket } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { Env } from '../src/config/env.js';
import { createApp } from './create-app.js';
import { appOrigin, testEnv } from './env.js';

interface Instance {
  app: INestApplication;
  url: string;
}

async function startInstance(env: Partial<Env> = {}): Promise<Instance> {
  const app = await createApp(testEnv(env));
  await app.listen(0, '127.0.0.1');
  const server: { address(): AddressInfo } = app.getHttpServer();
  return { app, url: `http://127.0.0.1:${server.address().port}` };
}

const sockets: Socket[] = [];

function connect({ url }: Instance, origin: string): Promise<Socket> {
  const socket = io(`${url}/experiments`, {
    path: '/api/socket.io',
    transports: ['websocket'],
    extraHeaders: { origin },
    reconnection: false,
  });
  sockets.push(socket);
  return new Promise((resolve, reject) => {
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });
}

describe('realtime', () => {
  let first: Instance;
  let second: Instance;

  beforeAll(async () => {
    first = await startInstance();
    second = await startInstance();
  });
  afterEach(() => {
    for (const socket of sockets.splice(0)) socket.disconnect();
  });
  afterAll(async () => {
    await first.app.close();
    await second.app.close();
  });

  it('passes a room message from one instance to another', async () => {
    const sender = await connect(first, appOrigin);
    const receiver = await connect(second, appOrigin);
    const sent = await sender.emitWithAck('join', { room: 'table' });
    const received = await receiver.emitWithAck('join', { room: 'table' });
    expect(sent.instanceId).not.toBe(received.instanceId);

    const echo = new Promise((resolve) => receiver.once('echo', resolve));
    sender.emit('echo', { room: 'table', message: 'hello' });

    expect(await echo).toEqual({
      message: 'hello',
      instanceId: sent.instanceId,
    });
  });

  it('keeps the messages of a preview away from other deployments', async () => {
    const preview = await startInstance({
      VERCEL_ENV: 'preview',
      VERCEL_GIT_COMMIT_REF: 'feat/other',
    });
    try {
      const outsider = await connect(first, appOrigin);
      const insider = await connect(preview, appOrigin);
      await outsider.emitWithAck('join', { room: 'shared' });
      await insider.emitWithAck('join', { room: 'shared' });
      const heard: string[] = [];
      outsider.on('echo', ({ message }) => heard.push(message));

      insider.emit('echo', { room: 'shared', message: 'from the preview' });
      // Arrives on the outsider's own instance, after anything Redis delivered first.
      await setTimeout(300);
      outsider.emit('echo', { room: 'shared', message: 'own' });

      await expect.poll(() => heard).toEqual(['own']);
    } finally {
      await preview.app.close();
    }
  });

  it('refuses a wrong origin at the handshake', async () => {
    await expect(connect(first, 'https://evil.example')).rejects.toThrow();
  });
});
