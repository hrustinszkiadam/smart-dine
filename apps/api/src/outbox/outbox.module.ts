import { Global, Module } from '@nestjs/common';
import { LiveGateway } from '../live/live.gateway.js';
import { OutboxService } from './outbox.service.js';

@Global()
@Module({
  providers: [LiveGateway, OutboxService],
  exports: [OutboxService],
})
export class OutboxModule {}
