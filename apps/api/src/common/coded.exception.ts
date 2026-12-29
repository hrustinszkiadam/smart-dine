import { HttpException } from '@nestjs/common';
import type { ErrorCode } from '@smartdine/contracts';

/** For errors that the status alone doesn't describe. */
export class CodedException extends HttpException {
  constructor(
    status: number,
    readonly code: ErrorCode,
  ) {
    super(code, status);
  }
}
