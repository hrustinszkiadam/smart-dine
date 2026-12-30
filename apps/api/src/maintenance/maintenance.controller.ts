import { timingSafeEqual } from 'node:crypto';
import {
  Controller,
  Headers,
  HttpCode,
  Inject,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Access } from '../auth/access.js';
import { ENV, type Env } from '../config/env.js';
import { OutboxService } from '../outbox/outbox.service.js';
import { CleanupService } from './cleanup.service.js';

@Access('public')
@ApiExcludeController()
@Controller('maintenance')
export class MaintenanceController {
  constructor(
    private readonly cleanup: CleanupService,
    private readonly outbox: OutboxService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Vercel calls this every hour and sends CRON_SECRET. */
  @Post('cleanup')
  @HttpCode(204)
  async runCleanup(@Headers('authorization') authorization = '') {
    const secret = this.env.CRON_SECRET;
    if (!secret || !isEqual(authorization, `Bearer ${secret}`)) {
      throw new UnauthorizedException();
    }
    await this.outbox.process();
    await this.cleanup.run();
  }
}

function isEqual(given: string, expected: string) {
  const [a, b] = [Buffer.from(given), Buffer.from(expected)];
  return a.length === b.length && timingSafeEqual(a, b);
}
