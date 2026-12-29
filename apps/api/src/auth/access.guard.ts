import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type Database, schema, withTenant } from '@smartdine/db';
import { getIP } from 'better-auth/api';
import { fromNodeHeaders } from 'better-auth/node';
import { and, eq } from 'drizzle-orm';
import type { Response } from 'express';
import { z } from 'zod';
import { CodedException } from '../common/coded.exception.js';
import { DATABASE } from '../common/database.module.js';
import { type RateLimit, RateLimiter } from '../common/rate-limiter.js';
import { ENV, type Env, siteOrigins } from '../config/env.js';
import {
  ACCESS,
  type AccessLevel,
  type AppRequest,
  RATE_LIMIT,
} from './access.js';
import { AUTH } from './auth.token.js';
import type { Auth } from './auth.js';

const { memberships } = schema;
const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class AccessGuard implements CanActivate {
  private readonly origins: readonly string[];

  constructor(
    private readonly reflector: Reflector,
    private readonly rateLimiter: RateLimiter,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENV) env: Env,
  ) {
    this.origins = siteOrigins(env);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const level =
      this.reflector.getAllAndOverride<AccessLevel | undefined>(
        ACCESS,
        targets,
      ) ?? 'user';
    // Sockets have no session yet
    if (context.getType() !== 'http') return level === 'public';

    const request = context.switchToHttp().getRequest<AppRequest>();
    request.sessionUser = null;
    request.tenant = { userId: null, restaurantId: null };

    this.checkOrigin(request);
    await this.checkRateLimit(context, request);
    if (level === 'public') return true;

    const { headers, response: session } = await this.auth.api.getSession({
      headers: fromNodeHeaders(request.headers),
      returnHeaders: true,
    });
    if (!session) {
      // Removes the cookie of an ended session. With it, the next sign-in would lose its new cookie.
      context
        .switchToHttp()
        .getResponse<Response>()
        .append('Set-Cookie', headers.getSetCookie());
      if (level === 'visitor') return true;
      throw new UnauthorizedException();
    }
    const { id, name, email, isAnonymous } = session.user;
    request.sessionUser = {
      id,
      name,
      email,
      isAnonymous: isAnonymous === true,
    };
    request.tenant = { userId: id, restaurantId: null };

    if (level === 'staff' || level === 'owner') {
      await this.actForRestaurant(request, id, level);
    }
    return true;
  }

  /** The cookie goes along with requests from other sites, so a change must come from ours. */
  private checkOrigin({ method, headers }: AppRequest) {
    if (safeMethods.has(method) || !headers.cookie) return;
    if (!this.origins.includes(headers.origin ?? '')) {
      throw new ForbiddenException();
    }
  }

  private async checkRateLimit(context: ExecutionContext, request: AppRequest) {
    const limit = this.reflector.get<RateLimit | undefined>(
      RATE_LIMIT,
      context.getHandler(),
    );
    if (!limit) return;
    const ip =
      getIP(fromNodeHeaders(request.headers), this.auth.options) ?? request.ip;
    const wait = await this.rateLimiter.consume(
      `${context.getHandler().name}:${ip}`,
      limit,
    );
    if (wait === null) return;
    context
      .switchToHttp()
      .getResponse<Response>()
      .set('Retry-After', String(wait));
    throw new CodedException(429, 'RATE_LIMITED');
  }

  private async actForRestaurant(
    request: AppRequest,
    userId: string,
    level: 'staff' | 'owner',
  ) {
    const { data: restaurantId } = z
      .uuid()
      .safeParse(request.params['restaurantId']);
    if (!restaurantId) throw new NotFoundException();

    const tenant = { userId, restaurantId };
    const [membership] = await withTenant(this.db, tenant, (tx) =>
      tx
        .select({ role: memberships.role })
        .from(memberships)
        .where(
          and(
            eq(memberships.userId, userId),
            eq(memberships.restaurantId, restaurantId),
          ),
        ),
    );
    if (!membership || (level === 'owner' && membership.role !== 'owner')) {
      throw new ForbiddenException();
    }
    request.tenant = tenant;
  }
}
