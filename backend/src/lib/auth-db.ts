import { createPool, type Pool } from 'mysql2/promise';
import { databaseName } from './auth-config';

let pool: Pool | undefined;
/** A separate SQL connection pool, but the SAME MySQL database as Prisma. */
export function authDb(): Pool {
  const value = process.env.DATABASE_URL;
  const name = databaseName(value);
  if (process.env.AUTH_DATABASE_URL?.trim()) {
    throw new Error('AUTH_DATABASE_URL is obsolete. Remove it: auth tables now live in DATABASE_URL.');
  }
  const url = new URL(value!);
  pool ??= createPool({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: name,
    waitForConnections: true,
    connectionLimit: 5,
    supportBigNumbers: true,
    bigNumberStrings: true,
  });
  return pool;
}
export async function closeAuthDb() {
  if (pool) {
    const closing = pool;
    pool = undefined;
    await closing.end();
  }
}
