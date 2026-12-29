import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { describeError } from './describe-error.js';

const query = 'select * from "users" where "email" = $1';
const email = 'guest@example.com';

describe('describeError', () => {
  it('describes a failed query without its values', () => {
    const cause = Object.assign(
      new Error(`duplicate key\n    at ${email}:1:1`),
      { code: '23505' },
    );
    const description = describeError(
      new DrizzleQueryError(query, [email], cause),
    );
    expect(description).not.toContain(email);
    expect(description).not.toContain('duplicate key');
    expect(description).toContain(query);
    expect(description).toContain('23505');
    expect(description).toMatch(/\n {4}at .*describe-error\.test/);
  });

  it('keeps the stack of other errors', () => {
    const error = new Error('broken');
    expect(describeError(error)).toBe(error.stack);
  });
});
