import { Inject, Injectable } from '@nestjs/common';
import type { Employee, NewEmployee } from '@smartdine/contracts';
import { type Database, schema, withTenant } from '@smartdine/db';
import { and, eq, isNull } from 'drizzle-orm';
import type { Actor } from '../auth/access.js';
import { CodedException } from '../common/coded.exception.js';
import { violates } from '../common/database-errors.js';
import { DATABASE } from '../common/database.module.js';
import { RateLimiter } from '../common/rate-limiter.js';
import { ENV, type Env } from '../config/env.js';
import { record } from './audit.js';
import { createKioskToken, hashPin } from './pin.js';

const { employees } = schema;

const wrongPins = { max: 8, seconds: 10 * 60 };

@Injectable()
export class KioskService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
    private readonly rateLimiter: RateLimiter,
  ) {}

  async unlock(actor: Actor, pin: string) {
    const { restaurantId, userId, sessionId } = actor;
    const attempts = `pin:${restaurantId}:${userId}`;
    // Counted before looking, so that many guesses at once don't slip through
    if ((await this.rateLimiter.consume(attempts, wrongPins)) !== null) {
      throw new CodedException(429, 'RATE_LIMITED');
    }
    const employee = await withTenant(this.db, actor, async (tx) => {
      const [match] = await tx
        .select({ id: employees.id, name: employees.name })
        .from(employees)
        .where(
          and(
            eq(employees.restaurantId, restaurantId),
            eq(employees.pinHash, this.hash(restaurantId, pin)),
            isNull(employees.deactivatedAt),
          ),
        );
      if (match) {
        const unlocked = { ...actor, employee: match };
        await record(tx, unlocked, 'kiosk.unlocked', match.id);
      }
      return match;
    });
    if (!employee) throw new CodedException(403, 'WRONG_PIN');
    await this.rateLimiter.refund(attempts);

    const token = createKioskToken(this.env.BETTER_AUTH_SECRET, {
      restaurantId,
      sessionId,
      employeeId: employee.id,
    });
    return { employee, token };
  }

  async addEmployee(
    actor: Actor,
    { name, pin }: NewEmployee,
  ): Promise<Employee> {
    const { restaurantId } = actor;
    try {
      return await withTenant(this.db, actor, async (tx) => {
        const [employee] = await tx
          .insert(employees)
          .values({
            restaurantId,
            name,
            pinHash: this.hash(restaurantId, pin),
          })
          .returning({ id: employees.id, name: employees.name });
        await record(tx, actor, 'employee.added', employee!.id);
        return employee!;
      });
    } catch (error) {
      if (violates(error, 'employees_active_pin')) {
        throw new CodedException(409, 'PIN_TAKEN');
      }
      throw error;
    }
  }

  private hash(restaurantId: string, pin: string) {
    return hashPin(this.env.BETTER_AUTH_SECRET, restaurantId, pin);
  }
}
