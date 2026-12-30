import { Inject, Injectable } from '@nestjs/common';
import type { Me, SignInProvider } from '@smartdine/contracts';
import { type Database, schema, withTenant } from '@smartdine/db';
import { asc, eq, sql } from 'drizzle-orm';
import { DATABASE } from '../common/database.module.js';
import { ENV, type Env } from '../config/env.js';
import type { SessionUser } from './access.js';
import { signInProvidersOf } from './auth.js';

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
          isDemo: sql<boolean>`${restaurants.demoExpiresAt} IS NOT NULL`,
        })
        .from(memberships)
        .innerJoin(restaurants, eq(restaurants.id, memberships.restaurantId))
        .where(eq(memberships.userId, userId))
        .orderBy(asc(restaurants.slug)),
    );
  }
}
