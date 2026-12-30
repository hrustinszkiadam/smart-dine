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
import { isSame } from '../common/signature.js';
import { ENV, type Env } from '../config/env.js';
import { OutboxService } from '../outbox/outbox.service.js';
import { SettlementService } from '../payments/settlement.service.js';
import { WaitlistService } from '../waitlist/waitlist.service.js';
import { CleanupService } from './cleanup.service.js';

@Access('public')
@ApiExcludeController()
@Controller('maintenance')
export class MaintenanceController {
  constructor(
    private readonly cleanup: CleanupService,
    private readonly outbox: OutboxService,
    private readonly settlement: SettlementService,
    private readonly waitlist: WaitlistService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Vercel calls this every hour and sends CRON_SECRET. */
  @Post('cleanup')
  @HttpCode(204)
  async runCleanup(@Headers('authorization') authorization = '') {
    const secret = this.env.CRON_SECRET;
    if (!secret || !isSame(authorization, `Bearer ${secret}`)) {
      throw new UnauthorizedException();
    }
    await this.settlement.catchUp();
    await this.cleanup.run();
    await this.waitlist.checkAll();
    await this.outbox.process();
  }
}
