import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { ApiHeader } from '@nestjs/swagger';
import type { Request } from 'express';
import { z } from 'zod';
import { ValidationException } from './validation.exception.js';

const headerSchema = z.object({
  'idempotency-key': z.string().regex(/^[\w-]{8,100}$/),
});

export const NeedsIdempotencyKey = () =>
  ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Send the same key when repeating the same request',
    schema: { type: 'string', pattern: '^[\\w-]{8,100}$' },
  });

export const IdempotencyKey = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => {
    const { headers } = context.switchToHttp().getRequest<Request>();
    const parsed = headerSchema.safeParse(headers);
    if (!parsed.success) throw new ValidationException(parsed.error.issues);
    return parsed.data['idempotency-key'];
  },
);
