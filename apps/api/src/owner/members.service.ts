import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Member, MemberList, NewMember } from '@smartdine/contracts';
import { type Database, withTenant } from '@smartdine/db';
import { sql } from 'drizzle-orm';
import type { Actor } from '../auth/access.js';
import { CodedException } from '../common/coded.exception.js';
import { DATABASE } from '../common/database.module.js';
import { record } from '../kiosk/audit.js';

/** Requests can't read accounts, so functions in the database do it, for owners only. */
@Injectable()
export class MembersService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  list(actor: Actor): Promise<MemberList> {
    return withTenant(this.db, actor, async (tx) => {
      const { rows } = await tx.execute<Member & Record<string, unknown>>(
        sql`SELECT user_id AS "userId", name, email, role FROM restaurant_members() ORDER BY role, name, user_id`,
      );
      return { items: rows };
    });
  }

  /** Gives an account that already belongs to the restaurant its new role. */
  async add(actor: Actor, { email, role }: NewMember) {
    await withTenant(this.db, actor, async (tx) => {
      const { rows } = await tx.execute<{ id: string }>(
        sql`SELECT added AS id FROM add_member(${email}, ${role}) AS added`,
      );
      const [added] = rows;
      if (!added) throw new CodedException(404, 'ACCOUNT_NOT_FOUND');
      if (added.id !== actor.userId) {
        await record(tx, actor, 'account.added', added.id, { role });
      }
    });
  }

  async remove(actor: Actor, userId: string) {
    await withTenant(this.db, actor, async (tx) => {
      const { rows } = await tx.execute(
        sql`SELECT remove_member(${userId}::uuid)`,
      );
      if (rows.length === 0) throw new NotFoundException();
      await record(tx, actor, 'account.removed', userId);
    });
  }
}
