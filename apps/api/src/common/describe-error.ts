import { DrizzleQueryError } from 'drizzle-orm';

export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  if (!(error instanceof DrizzleQueryError)) {
    return error.stack ?? String(error);
  }
  const { cause } = error;
  const code = cause && 'code' in cause ? String(cause.code) : 'unknown';
  return [
    `Failed query (code ${code}): ${error.query}`,
    ...framesOf(cause),
  ].join('\n');
}

// The message can span lines and hold values, so frames are read only after it.
function framesOf(error: Error | undefined): string[] {
  const stack = error?.stack ?? '';
  const start = stack.indexOf(error?.message ?? '');
  if (!error || start < 0) return [];
  return stack
    .slice(start + error.message.length)
    .split('\n')
    .filter((line) => line.startsWith('    at '));
}
