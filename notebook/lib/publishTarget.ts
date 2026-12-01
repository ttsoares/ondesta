// Req 14.6: only the real database may publish to the public bucket. Pure, unit-tested.
export const REAL_DB = "ondesta";
export const REAL_BUCKET = "ondesta";
export const TEST_BUCKET = "ondesta-test";

// null = no bucket configured for the real database (publish refuses with a clear message)
export function publishBucket(dbName: string, envBucket: string | undefined): string | null {
  const env = envBucket?.trim() || undefined;
  if (dbName === REAL_DB) return env ?? null;
  return env && env !== REAL_BUCKET ? env : TEST_BUCKET; // samples never reach the public site
}
