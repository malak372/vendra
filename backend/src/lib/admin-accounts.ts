import bcrypt from 'bcryptjs';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import type { PoolConnection } from 'mysql2/promise';
import { accountTransaction, duplicateKey, insertAccount, type ManagedRole } from './accounts';
import { HttpError } from './http';
import { rotateSessionGeneration } from './sessions';

async function lockAccount(connection: PoolConnection, id: string) {
  const [rows] = await connection.execute<RowDataPacket[]>(
    'SELECT role, is_active FROM app_users WHERE id=CAST(? AS UNSIGNED) FOR UPDATE', [id],
  );
  if (!rows.length) throw new HttpError(404, 'Account not found');
  return rows[0];
}

export function createAdminAccountActions(
  transaction = accountTransaction,
  rotate = rotateSessionGeneration,
  insert = insertAccount,
) {
  return {
    async create(email: string, password: string, role: ManagedRole) {
      const hash = await bcrypt.hash(password, 12);
      try {
        return await insert(email, hash, role);
      } catch (error) {
        if (duplicateKey(error)) throw new HttpError(409, 'Email already registered');
        throw error;
      }
    },

    async setActive(actorId: string, userId: string, active: boolean) {
      if (actorId === userId) throw new HttpError(403, 'You cannot change your own account status');
      return transaction(async (connection) => {
        const account = await lockAccount(connection, userId);
        if (account.role !== 'customer' && account.role !== 'merchant') {
          throw new HttpError(403, 'Administrator accounts cannot be changed here');
        }
        if (account.is_active === Number(active)) return false;
        // Rotate on both transitions while the account row is locked. A
        // rollback after rotation safely invalidates sessions as well.
        await rotate(userId);
        await connection.execute('UPDATE app_users SET is_active=? WHERE id=CAST(? AS UNSIGNED)', [Number(active), userId]);
        return true;
      });
    },

    async assign(userId: string, storeId: number) {
      return transaction(async (connection) => {
        const account = await lockAccount(connection, userId);
        if (account.role !== 'merchant' || account.is_active !== 1) {
          throw new HttpError(409, 'An active merchant account is required');
        }
        const [stores] = await connection.execute<RowDataPacket[]>(
          'SELECT tenant_id FROM stores WHERE id=? LOCK IN SHARE MODE', [storeId],
        );
        if (!stores.length) throw new HttpError(404, 'Store is unavailable');
        const tenantId = Number(stores[0].tenant_id);
        try {
          await connection.execute(
            'INSERT INTO merchant_assignments(user_id,store_id,tenant_id) VALUES(CAST(? AS UNSIGNED),?,?)',
            [userId, storeId, tenantId],
          );
        } catch (error) {
          if (duplicateKey(error)) throw new HttpError(409, 'This merchant already has an assignment for this store');
          throw error;
        }
        return tenantId;
      });
    },

    async removeAssignment(userId: string, storeId: number) {
      await transaction(async (connection) => {
        const account = await lockAccount(connection, userId);
        if (account.role !== 'merchant') throw new HttpError(409, 'A merchant account is required');
        const [result] = await connection.execute<ResultSetHeader>(
          'DELETE FROM merchant_assignments WHERE user_id=CAST(? AS UNSIGNED) AND store_id=?', [userId, storeId],
        );
        if (!result.affectedRows) throw new HttpError(404, 'Store assignment no longer exists');
      });
    },
  };
}
