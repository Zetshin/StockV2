/** Walks wrapped driver error causes to detect SQLite or PostgreSQL unique constraint violations. */
export function isUniqueViolation(error: unknown): boolean {
  for (
    let e = error as { code?: string; rawCode?: number; cause?: unknown } | undefined;
    e;
    e = e.cause as typeof e
  ) {
    if (
      e.code === 'SQLITE_CONSTRAINT_UNIQUE' ||
      e.code === 'SQLITE_CONSTRAINT' ||
      e.rawCode === 2067 ||
      e.code === '23505'
    ) {
      return true;
    }
  }
  return false;
}
