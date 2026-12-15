import type { RowDataPacket } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { authDb } from './auth-db';
import { HttpError } from './http';

export type ManagedRole = 'customer' | 'merchant';

export async function accountTransaction<T>(work: (connection: PoolConnection) => Promise<T>): Promise<T> {
  const connection = await authDb().getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch {
      connection.destroy();
    }
    throw error;
  } finally {
    connection.release();
  }
}

export function duplicateKey(error: unknown) {
  return (error as { code?: string } | null)?.code === 'ER_DUP_ENTRY';
}

export async function insertAccount(email: string, passwordHash: string, role: ManagedRole): Promise<string> {
  return accountTransaction(async (connection) => {
    await connection.execute(
      'INSERT INTO app_users(email,password_hash,role,is_active) VALUES(?,?,?,1)', [email, passwordHash, role],
    );
    const [rows] = await connection.query<RowDataPacket[]>('SELECT CAST(LAST_INSERT_ID() AS CHAR) AS id');
    if (typeof rows[0]?.id !== 'string' || !/^[1-9]\d*$/.test(rows[0].id)) {
      throw new HttpError(500, 'Could not read the created account ID');
    }
    return rows[0].id;
  });
}
