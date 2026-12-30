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
import { reservationTokenHeader, tableTokenHeader } from '@smartdine/contracts';
import { type Database, schema, withTenant } from '@smartdine/db';
import { getIP } from 'better-auth/api';
import { parseCookies } from 'better-auth/cookies';
import { fromNodeHeaders } from 'better-auth/node';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { Response } from 'express';
import { z } from 'zod';
import { CodedException } from '../common/coded.exception.js';
import { DATABASE } from '../common/database.module.js';
import { type RateLimit, RateLimiter } from '../common/rate-limiter.js';
import { ENV, type Env, siteOrigins } from '../config/env.js';
import { kioskCookie, readKioskToken } from '../kiosk/pin.js';
import {
  ACCESS,
  type AccessLevel,
  type Actor,
  type AppRequest,
  RATE_LIMIT,
} from './access.js';
import { AUTH } from './auth.token.js';
import type { Auth } from './auth.js';
import { isAdmin, roleAt } from './membership.js';
import { readReservationToken } from './reservation-token.js';
import { tableTenant, tabOf } from './table-token.js';

const { employees } = schema;
const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class AccessGuard implements CanActivate {
  private readonly origins: readonly string[];

  constructor(
    private readonly reflector: Reflector,
    private readonly rateLimiter: RateLimiter,
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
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
    // Sockets are checked when they connect, in the gateway
    if (context.getType() !== 'http') return level === 'public';

    const request = context.switchToHttp().getRequest<AppRequest>();
    request.sessionUser = null;
    request.tenant = { userId: null, restaurantId: null };

    // Vercel's scheduler sends a cookie but no origin, and public routes ignore cookies
    if (level !== 'public') this.checkOrigin(request);
    await this.checkRateLimit(context, request);
    if (level === 'public') return true;
    if (level === 'table') {
      await this.sitAtTable(request);
      return true;
    }
    if (level === 'reservation') {
      await this.openReservation(request);
      return true;
    }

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

    if (level === 'admin' && !(await isAdmin(this.db, id))) {
      throw new ForbiddenException();
    }
    if (level === 'staff' || level === 'kiosk' || level === 'owner') {
      await this.actForRestaurant(
        request,
        { userId: id, sessionId: session.session.id },
        level,
      );
    }
    return true;
  }

  private async sitAtTable(request: AppRequest) {
    const token = request.get(tableTokenHeader);
    if (!token || !(await tabOf(this.db, token))) {
      throw new CodedException(401, 'TABLE_CLOSED');
    }
    request.tenant = tableTenant(token);
  }

  /** Acts as the guest, but only the routes for this reservation take the token. */
  private async openReservation(request: AppRequest) {
    const token = request.get(reservationTokenHeader) ?? '';
    const id = readReservationToken(this.env.BETTER_AUTH_SECRET, token);
    if (!id) throw new UnauthorizedException();
    const { rows } = await withTenant(
      this.db,
      { userId: null, restaurantId: null },
      (tx) =>
        tx.execute<{ guest: string | null }>(
          sql`SELECT reservation_guest(${id}) AS guest`,
        ),
    );
    const userId = rows[0]?.guest;
    if (!userId) throw new UnauthorizedException();
    request.tenant = { userId, restaurantId: null };
    request.reservationId = id;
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
    { userId, sessionId }: { userId: string; sessionId: string },
    level: 'staff' | 'kiosk' | 'owner',
  ) {
    const { data: restaurantId } = z
      .uuid()
      .safeParse(request.params['restaurantId']);
    if (!restaurantId) throw new NotFoundException();

    const role = await roleAt(this.db, userId, restaurantId);
    if (!role || (level === 'owner' && role !== 'owner')) {
      throw new ForbiddenException();
    }
    const employee = await this.employeeAt(request, {
      userId,
      restaurantId,
      sessionId,
    });
    if (level === 'kiosk' && !employee) {
      throw new CodedException(403, 'KIOSK_LOCKED');
    }
    request.tenant = { userId, restaurantId };
    request.actor = { userId, restaurantId, sessionId, employee };
  }

  /** The database has the last word, because the employee may have left since. */
  private async employeeAt(
    { headers }: AppRequest,
    { sessionId, ...tenant }: Omit<Actor, 'employee'>,
  ) {
    const token = parseCookies(headers.cookie ?? '').get(kioskCookie);
    const employeeId =
      token &&
      readKioskToken(this.env.BETTER_AUTH_SECRET, token, {
        restaurantId: tenant.restaurantId,
        sessionId,
      });
    if (!employeeId) return null;
    const [employee] = await withTenant(this.db, tenant, (tx) =>
      tx
        .select({ id: employees.id, name: employees.name })
        .from(employees)
        .where(
          and(eq(employees.id, employeeId), isNull(employees.deactivatedAt)),
        ),
    );
    return employee ?? null;
  }
}
