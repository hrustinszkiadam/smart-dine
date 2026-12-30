import { setTimeout } from 'node:timers/promises';
import { Inject } from '@nestjs/common';
import { type OnGatewayInit, WebSocketGateway } from '@nestjs/websockets';
import type { LiveEvent } from '@smartdine/contracts';
import type { Database } from '@smartdine/db';
import { fromNodeHeaders } from 'better-auth/node';
import type { Namespace, Socket } from 'socket.io';
import { z } from 'zod';
import { AUTH } from '../auth/auth.token.js';
import type { Auth } from '../auth/auth.js';
import { roleAt } from '../auth/membership.js';
import { tabOf } from '../auth/table-token.js';
import { DATABASE } from '../common/database.module.js';

const redisTimeoutMs = 5000;
const screenSchema = z.object({ restaurantId: z.uuid() });
const phoneSchema = z.object({ tableToken: z.string() });

/** One room for each restaurant. A connection counts as open only once it is in its room. */
@WebSocketGateway({ namespace: '/live' })
export class LiveGateway implements OnGatewayInit<Namespace> {
  private namespace!: Namespace;

  constructor(
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(DATABASE) private readonly db: Database,
  ) {}

  afterInit(namespace: Namespace) {
    this.namespace = namespace;
    namespace.use((socket, next) => {
      this.join(socket).then(
        (refusal) => next(refusal ? new Error(refusal) : undefined),
        next,
      );
    });
  }

  /** Reaches the screens on every instance, and fails if Redis doesn't take the event. */
  async send(restaurantId: string, event: LiveEvent) {
    this.namespace.to(restaurantId).emit(event);
    // Socket.IO doesn't say when Redis has the event, but this answer comes after it
    await Promise.race([
      this.namespace.adapter.serverCount(),
      setTimeout(redisTimeoutMs, undefined, { ref: false }).then(() => {
        throw new Error('Redis did not answer');
      }),
    ]);
  }

  private async join(socket: Socket) {
    const { data: phone } = phoneSchema.safeParse(socket.handshake.auth);
    if (phone) {
      const tab = await tabOf(this.db, phone.tableToken);
      if (!tab) return 'FORBIDDEN';
      await socket.join(tab.restaurantId);
      return null;
    }
    const { data } = screenSchema.safeParse(socket.handshake.auth);
    const session = await this.auth.api.getSession({
      headers: fromNodeHeaders(socket.handshake.headers),
    });
    if (!session) return 'UNAUTHENTICATED';
    if (!data || !(await roleAt(this.db, session.user.id, data.restaurantId))) {
      return 'FORBIDDEN';
    }
    await socket.join(data.restaurantId);
    return null;
  }
}
