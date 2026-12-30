/** Whether PostgreSQL refused a query because of this constraint. */
export function violates(error: unknown, constraint: string): boolean {
  if (!(error instanceof Error)) return false;
  const { cause } = error;
  return (
    cause instanceof Error &&
    'constraint' in cause &&
    cause.constraint === constraint
  );
}
