import type { IncomingMessage } from 'node:http';
import { setTimeout } from 'node:timers/promises';
import type { INestApplication } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import type { Redis } from 'ioredis';
import type { Server, ServerOptions } from 'socket.io';
import { createRedisClient } from '../common/redis-client.js';
import { type Env, redisPrefix } from '../config/env.js';

// quit() lets subscriptions that are still in flight finish, which disconnect()
// would reject with nobody to catch it. It never returns while Redis is down.
async function close(client: Redis): Promise<void> {
  if (client.status !== 'wait') {
    await Promise.race([
      client.quit(),
      setTimeout(1000, undefined, { ref: false }),
    ]);
  }
  client.disconnect();
}

export class RedisIoAdapter extends IoAdapter {
  private readonly publisher: Redis;
  private readonly subscriber: Redis;

  constructor(
    app: INestApplication,
    private readonly env: Env,
  ) {
    super(app);
    // A subscription made while Redis is down must wait, not fail.
    this.publisher = createRedisClient(env.REDIS_URL, {
      maxRetriesPerRequest: null,
    });
    this.subscriber = createRedisClient(env.REDIS_URL, {
      maxRetriesPerRequest: null,
    });
  }

  override createIOServer(
    port: number | undefined,
    options?: Partial<ServerOptions>,
  ): Server {
    const server = super.createIOServer(port, {
      ...options,
      path: '/api/socket.io',
      transports: ['websocket'],
      serveClient: false,
      allowRequest: (request, callback) =>
        callback(null, this.isAllowedOrigin(request)),
    });
    server.adapter(
      createAdapter(this.publisher, this.subscriber, {
        key: `${redisPrefix(this.env)}:socket.io`,
      }),
    );
    return server;
  }

  override async dispose() {
    await Promise.all([close(this.publisher), close(this.subscriber)]);
  }

  private isAllowedOrigin({ headers }: IncomingMessage): boolean {
    const { origin, host } = headers;
    if (!origin || !URL.canParse(origin)) return false;
    if (origin === new URL(this.env.APP_URL).origin) return true;
    // Each Vercel preview has its own domain, which APP_URL cannot name.
    return this.env.VERCEL_ENV === 'preview' && new URL(origin).host === host;
  }
}
