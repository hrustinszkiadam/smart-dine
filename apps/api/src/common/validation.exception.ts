import { BadRequestException } from '@nestjs/common';
import type { Problem } from '@smartdine/contracts';

type Issues = NonNullable<Problem['errors']>;

interface Issue {
  readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }>;
}

export class ValidationException extends BadRequestException {
  readonly errors: Issues;

  constructor(issues: readonly Issue[]) {
    super();
    this.errors = issues.map((issue) => ({
      path: (issue.path ?? [])
        .map((segment) =>
          String(typeof segment === 'object' ? segment.key : segment),
        )
        .join('.'),
      code:
        'code' in issue && typeof issue.code === 'string'
          ? issue.code
          : 'invalid',
    }));
  }
}
