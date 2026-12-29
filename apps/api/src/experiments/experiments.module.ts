import { Module } from '@nestjs/common';
import { ExperimentsGateway } from './experiments.gateway.js';

@Module({ providers: [ExperimentsGateway] })
export class ExperimentsModule {}
