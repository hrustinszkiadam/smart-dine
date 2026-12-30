import {
  createParamDecorator,
  type ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { Employee } from '@smartdine/contracts';
import type { Tenant } from '@smartdine/db';
import type { Request } from 'express';
import type { RateLimit } from '../common/rate-limiter.js';

/**
 * Who may call a route. Without this decorator a session is required.
 * `public` never looks at the session. `visitor` uses it when there is one.
 * `staff` and `owner` need that role at the restaurant in the route's `:restaurantId`.
 * `admin` is for whoever may publish restaurants.
 * `kiosk` is `staff` with an employee who has entered their PIN.
 * `table` needs no session but the token of a table's QR code.
 * `reservation` needs no session but the token from an email about the reservation.
 */
export type AccessLevel =
  | 'public'
  | 'visitor'
  | 'user'
  | 'staff'
  | 'kiosk'
  | 'owner'
  | 'admin'
  | 'table'
  | 'reservation';
export const ACCESS = 'access';
export const Access = (level: AccessLevel) => SetMetadata(ACCESS, level);

export const RATE_LIMIT = 'rate-limit';
/** Counts the requests of one IP address to this route. */
export const Limit = (limit: RateLimit) => SetMetadata(RATE_LIMIT, limit);

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  isAnonymous: boolean;
}

export type UserTenant = Tenant & { userId: string };

/** Who acts for a restaurant: the account on the device, and the employee using it. */
export interface Actor {
  userId: string;
  restaurantId: string;
  sessionId: string;
  /** Null while the kiosk is locked. */
  employee: Employee | null;
}

export interface AppRequest extends Request {
  sessionUser: SessionUser | null;
  tenant: Tenant;
  /** Only on routes for members of a restaurant. */
  actor?: Actor;
  /** Only on routes that open one reservation with its token. */
  reservationId?: string;
}

const requestOf = (context: ExecutionContext) =>
  context.switchToHttp().getRequest<AppRequest>();

/** Null only on `visitor` routes without a session. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => requestOf(context).sessionUser,
);

/** Who the database should treat the request as. */
export const CurrentTenant = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => requestOf(context).tenant,
);

export const CurrentActor = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => requestOf(context).actor,
);

export const CurrentReservationId = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    requestOf(context).reservationId,
);
