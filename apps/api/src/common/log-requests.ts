import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

const logger = new Logger('Request');

/** Logs the route's pattern, never the address, which can hold a name that somebody searched for. */
export function logRequests(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  const startedAt = performance.now();
  response.on('finish', () => {
    const route = request.route as { path: string } | undefined;
    logger.log({
      // Vercel's own logs of the website and the API have the same id
      requestId: request.get('x-vercel-id'),
      method: request.method,
      route: route?.path ?? null,
      status: response.statusCode,
      milliseconds: Math.round(performance.now() - startedAt),
    });
  });
  next();
}
