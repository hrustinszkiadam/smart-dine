import type { ErrorCode } from '@smartdine/contracts';

export class ApiError extends Error {
  /** Without a code there was no usable answer, so the request may be repeated. */
  constructor(readonly code?: ErrorCode) {
    super(`The API request failed: ${code ?? 'no answer'}`);
  }
}
