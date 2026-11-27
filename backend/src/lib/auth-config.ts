/** Auth tables live in the SAME database named by DATABASE_URL. */
export function databaseName(connectionUrl: string | undefined): string {
  if (!connectionUrl) throw new Error('DATABASE_URL is missing');
  const url = new URL(connectionUrl);
  if (url.protocol !== 'mysql:') throw new Error('DATABASE_URL must use mysql://');
  const name = decodeURIComponent(url.pathname.slice(1));
  if (!name || !/^[A-Za-z0-9_]+$/.test(name)) throw new Error('Invalid database name in DATABASE_URL');
  return name;
}

/** Explicitly authorize writes to new auth tables, not to coursework tables. */
export function authWritesAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  try {
    const name = databaseName(env.DATABASE_URL);
    return env.ENABLE_AUTH_WRITES === 'true' && env.AUTH_CONFIRM_DB === name;
  } catch {
    return false;
  }
}
