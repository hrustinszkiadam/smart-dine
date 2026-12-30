import type { IncomingMessage } from 'node:http';
import { setTimeout } from 'node:timers/promises';
import { type INestApplication, Logger } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import type { Redis } from 'ioredis';
import type { Server, ServerOptions } from 'socket.io';
import { createRedisClient } from '../common/redis-client.js';
import { type Env, redisPrefix, siteOrigins } from '../config/env.js';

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

const logger = new Logger('Realtime');

/** Socket.IO doesn't wait for these commands, so a failure would otherwise end the process. */
function createClient(url: string): Redis {
  // A subscription made while Redis is down must wait, not fail.
  const client = createRedisClient(url, { maxRetriesPerRequest: null });
  const send = client.sendCommand.bind(client);
  client.sendCommand = (command, stream) => {
    if (/publish|subscribe/.test(command.name)) {
      command.promise.catch((error: unknown) =>
        logger.warn(`Live updates may be missing: ${String(error)}`),
      );
    }
    return send(command, stream);
  };
  return client;
}

export class RedisIoAdapter extends IoAdapter {
  private readonly publisher: Redis;
  private readonly subscriber: Redis;

  constructor(
    app: INestApplication,
    private readonly env: Env,
  ) {
    super(app);
    this.publisher = createClient(env.REDIS_URL);
    this.subscriber = createClient(env.REDIS_URL);
  }

  override createIOServer(
    port: number | undefined,
    options?: Partial<ServerOptions>,
  ): Server {
    const server = super.createIOServer(port, {
      ...options,
      path: '/api/socket.io',
      // Next.js, which passes the connection on in local work, redirects a trailing slash
      addTrailingSlash: false,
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
    return siteOrigins(this.env).includes(headers.origin ?? '');
  }
}
