import { describe, expect, it } from 'vitest';
import { problemSchema } from './problem.js';

const problem = {
  type: 'about:blank',
  title: 'Not found',
  status: 404,
  code: 'NOT_FOUND',
};

describe('problemSchema', () => {
  it('accepts a known error code', () => {
    expect(problemSchema.parse(problem)).toEqual(problem);
  });

  it('rejects an unknown error code', () => {
    expect(problemSchema.safeParse({ ...problem, code: 'NOPE' }).success).toBe(
      false,
    );
  });
});
