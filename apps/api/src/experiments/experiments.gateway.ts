import { randomUUID } from 'node:crypto';
import { UsePipes, StandardSchemaValidationPipe } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';
import { z } from 'zod';
import { Access } from '../auth/access.js';

const joinSchema = z.object({ room: z.string().min(1).max(100) });
const echoSchema = joinSchema.extend({ message: z.string().max(1000) });

@Access('public')
@WebSocketGateway({ namespace: '/experiments' })
@UsePipes(
  new StandardSchemaValidationPipe({
    exceptionFactory: () => new WsException('VALIDATION_FAILED'),
  }),
)
export class ExperimentsGateway {
  @WebSocketServer()
  private readonly namespace!: Namespace;

  private readonly instanceId = randomUUID();

  @SubscribeMessage('join')
  async join(
    @ConnectedSocket() socket: Socket,
    @MessageBody({ schema: joinSchema }) { room }: z.infer<typeof joinSchema>,
  ) {
    await socket.join(room);
    return { room, instanceId: this.instanceId };
  }

  @SubscribeMessage('echo')
  echo(
    @MessageBody({ schema: echoSchema })
    { room, message }: z.infer<typeof echoSchema>,
  ) {
    this.namespace
      .to(room)
      .emit('echo', { message, instanceId: this.instanceId });
  }
}
