import { randomUUID } from 'node:crypto';
import { STATUS_CODES } from 'node:http';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { ErrorCode, Problem } from '@smartdine/contracts';
import type { Request, Response } from 'express';
import { CodedException } from './coded.exception.js';
import { describeError } from './describe-error.js';
import { ValidationException } from './validation.exception.js';

const codes: Partial<Record<number, ErrorCode>> = {
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  429: 'RATE_LIMITED',
  503: 'NOT_READY',
};

function codeFor(status: number): ErrorCode {
  return codes[status] ?? (status < 500 ? 'VALIDATION_FAILED' : 'INTERNAL');
}

@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const status =
      exception instanceof HttpException ? exception.getStatus() : 500;
    const requestId = request.get('x-vercel-id') ?? randomUUID();

    if (status >= 500) {
      this.logger.error(
        `Request ${requestId} failed`,
        describeError(exception),
      );
    }

    const problem: Problem = {
      type: 'about:blank',
      title: STATUS_CODES[status] ?? 'Error',
      status,
      code:
        exception instanceof CodedException ? exception.code : codeFor(status),
      instance: `urn:request:${requestId}`,
      ...(exception instanceof ValidationException && {
        errors: exception.errors,
      }),
    };
    response.status(status).type('application/problem+json').json(problem);
  }
}
