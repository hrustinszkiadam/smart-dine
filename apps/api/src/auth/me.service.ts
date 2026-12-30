import { Inject, Injectable } from '@nestjs/common';
import type { Me, SignInProvider } from '@smartdine/contracts';
import { type Database, schema, withTenant } from '@smartdine/db';
import { asc, eq } from 'drizzle-orm';
import { DATABASE } from '../common/database.module.js';
import { ENV, type Env } from '../config/env.js';
import type { SessionUser } from './access.js';
import { signInProvidersOf } from './auth.js';
import { isAdmin } from './membership.js';

const { memberships, restaurants } = schema;

@Injectable()
export class MeService {
  private readonly providers: SignInProvider[];

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENV) env: Env,
  ) {
    this.providers = Object.keys(signInProvidersOf(env)) as SignInProvider[];
  }

  async describe(user: SessionUser | null): Promise<Me> {
    return {
      user,
      providers: this.providers,
      isAdmin: user !== null && (await isAdmin(this.db, user.id)),
      memberships: user ? await this.membershipsOf(user.id) : [],
    };
  }

  private membershipsOf(userId: string) {
    return withTenant(this.db, { userId, restaurantId: null }, (tx) =>
      tx
        .select({
          restaurantId: restaurants.id,
          slug: restaurants.slug,
          name: restaurants.name,
          role: memberships.role,
        })
        .from(memberships)
        .innerJoin(restaurants, eq(restaurants.id, memberships.restaurantId))
        .where(eq(memberships.userId, userId))
        .orderBy(asc(restaurants.slug)),
    );
  }
}
