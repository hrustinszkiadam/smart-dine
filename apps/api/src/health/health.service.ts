import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Health, Readiness } from '@smartdine/contracts';
import type { Database } from '@smartdine/db';
import { sql } from 'drizzle-orm';
import type { Redis } from 'ioredis';
import { DATABASE } from '../common/database.module.js';
import { describeError } from '../common/describe-error.js';
import { REDIS } from '../common/redis.module.js';

const checkTimeoutMs = 2000;

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  getHealth(): Health {
    return { status: 'ok' };
  }

  async getReadiness(): Promise<Readiness> {
    const [database, redis] = await Promise.all([
      this.check('database', () => this.db.execute(sql`SELECT 1`)),
      this.check('redis', () => this.redis.ping()),
    ]);
    return {
      status: database === 'up' && redis === 'up' ? 'ready' : 'unavailable',
      checks: { database, redis },
    };
  }

  private async check(
    name: string,
    probe: () => Promise<unknown>,
  ): Promise<'up' | 'down'> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`No answer in ${checkTimeoutMs} ms`)),
        checkTimeoutMs,
      );
    });
    try {
      await Promise.race([probe(), timeout]);
      return 'up';
    } catch (error) {
      this.logger.warn(`The ${name} check failed: ${describeError(error)}`);
      return 'down';
    } finally {
      clearTimeout(timer);
    }
  }
}
