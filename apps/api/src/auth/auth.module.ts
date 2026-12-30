import { Global, Module } from '@nestjs/common';
import { APP_GUARD, ModuleRef } from '@nestjs/core';
import type { Database } from '@smartdine/db';
import { DATABASE } from '../common/database.module.js';
import { RateLimiter } from '../common/rate-limiter.js';
import { ENV, type Env } from '../config/env.js';
import { OutboxService } from '../outbox/outbox.service.js';
import { AccessGuard } from './access.guard.js';
import { createAuth } from './auth.js';
import { AUTH } from './auth.token.js';
import { MeController } from './me.controller.js';
import { MeService } from './me.service.js';

@Global()
@Module({
  controllers: [MeController],
  providers: [
    MeService,
    RateLimiter,
    {
      provide: AUTH,
      inject: [ENV, DATABASE, RateLimiter, ModuleRef],
      useFactory: (
        env: Env,
        db: Database,
        rateLimiter: RateLimiter,
        moduleRef: ModuleRef,
      ) =>
        createAuth(env, db, rateLimiter, () =>
          // Injecting it would be circular, because live screens check the session
          moduleRef.get(OutboxService, { strict: false }).processSoon(),
        ),
    },
    { provide: APP_GUARD, useClass: AccessGuard },
  ],
  exports: [AUTH, RateLimiter],
})
export class AuthModule {}
