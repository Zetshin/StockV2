/** Walks wrapped driver error causes to detect PostgreSQL unique constraint violations (23505). */
export function isUniqueViolation(error: unknown): boolean {
  for (
    let e = error as { code?: string; cause?: unknown } | undefined;
    e;
    e = e.cause as typeof e
  ) {
    if (e.code === '23505') {
      return true;
    }
  }
  return false;
}
