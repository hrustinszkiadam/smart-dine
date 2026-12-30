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
import { DATABASE } from '../common/database.module.js';

const handshakeSchema = z.object({ restaurantId: z.uuid() });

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

  /** Reaches the screens on every instance. */
  send(restaurantId: string, event: LiveEvent) {
    this.namespace.to(restaurantId).emit(event);
  }

  private async join(socket: Socket) {
    const { data } = handshakeSchema.safeParse(socket.handshake.auth);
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
