import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  Employee,
  EmployeeChange,
  EmployeeList,
  NewEmployee,
} from '@smartdine/contracts';
import {
  type Database,
  schema,
  type Transaction,
  withTenant,
} from '@smartdine/db';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import type { Actor } from '../auth/access.js';
import { CodedException } from '../common/coded.exception.js';
import { violates } from '../common/database-errors.js';
import { DATABASE } from '../common/database.module.js';
import { RateLimiter } from '../common/rate-limiter.js';
import { ENV, type Env } from '../config/env.js';
import { record } from './audit.js';
import { hashPin } from './pin.js';

const { employees } = schema;

const wrongPins = { max: 8, seconds: 10 * 60 };

@Injectable()
export class KioskService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
    private readonly rateLimiter: RateLimiter,
  ) {}

  async unlock(actor: Actor, pin: string): Promise<Employee> {
    const { restaurantId, userId } = actor;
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
    return employee;
  }

  listEmployees(actor: Actor): Promise<EmployeeList> {
    return withTenant(this.db, actor, async (tx) => ({
      items: await tx
        .select({ id: employees.id, name: employees.name })
        .from(employees)
        .where(isEmployed(actor))
        .orderBy(asc(employees.name), asc(employees.id)),
    }));
  }

  addEmployee(actor: Actor, { name, pin }: NewEmployee): Promise<Employee> {
    const { restaurantId } = actor;
    return this.saveEmployee(actor, async (tx) => {
      const [employee] = await tx
        .insert(employees)
        .values({ restaurantId, name, pinHash: this.hash(restaurantId, pin) })
        .returning({ id: employees.id, name: employees.name });
      await record(tx, actor, 'employee.added', employee!.id, { name });
      return employee!;
    });
  }

  /** A new PIN doesn't lock the kiosks that the employee has already opened. */
  changeEmployee(actor: Actor, id: string, { name, pin }: EmployeeChange) {
    return this.saveEmployee(actor, async (tx) => {
      const isThisOne = and(eq(employees.id, id), isEmployed(actor));
      const [before] = await tx
        .select({ name: employees.name })
        .from(employees)
        .where(isThisOne)
        .for('update');
      if (!before) throw new NotFoundException();
      await tx
        .update(employees)
        .set({
          name,
          pinHash: pin && this.hash(actor.restaurantId, pin),
        })
        .where(isThisOne);
      if (name && name !== before.name) {
        await record(tx, actor, 'employee.renamed', id, {
          name,
          previousName: before.name,
        });
      }
      if (pin) {
        await record(tx, actor, 'employee.pin_replaced', id, {
          name: name ?? before.name,
        });
      }
    });
  }

  /** The row stays, because the history still refers to it. */
  async deactivateEmployee(actor: Actor, id: string) {
    await withTenant(this.db, actor, async (tx) => {
      const [left] = await tx
        .update(employees)
        .set({ deactivatedAt: sql`now()` })
        .where(and(eq(employees.id, id), isEmployed(actor)))
        .returning({ name: employees.name });
      if (!left) throw new NotFoundException();
      await record(tx, actor, 'employee.deactivated', id, left);
    });
  }

  private async saveEmployee<T>(
    actor: Actor,
    work: (tx: Transaction) => Promise<T>,
  ): Promise<T> {
    try {
      return await withTenant(this.db, actor, work);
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

const isEmployed = ({ restaurantId }: Actor) =>
  and(
    eq(employees.restaurantId, restaurantId),
    isNull(employees.deactivatedAt),
  );
