import type { RowDataPacket } from 'mysql2';
import { authDb } from './auth-db';
import { count, createOrderCount, type SnapshotStore } from './admin-order-count';
import { log } from './logger';

const windowSize = 1000;
const eligible = ['paid', 'fulfilled', 'shipped', 'delivered'];

type Query = (sql: string, params?: (number | string[])[]) => Promise<Record<string, unknown>[]>;

const query: Query = async (sql, params) => {
  const [rows] = await authDb().query<RowDataPacket[]>({ sql, timeout: 15_000 }, params);
  return rows;
};

// The two overview queries and recent activity can run together. Restoring
// a fresh snapshot otherwise leaves the pool empty after a process restart.
export async function warmDashboardPool(
  counting: boolean,
  acquire: () => Promise<{ release(): void }> = () => authDb().getConnection(),
) {
  const slots = counting ? 2 : 3;
  await Promise.all(Array.from({ length: slots }, async () => {
    const connection = await acquire();
    connection.release();
  }));
}

async function metric<T>(name: string, read: () => Promise<T>) {
  try {
    return await read();
  } catch {
    log('warn', 'admin_metric_unavailable', { metric: name });
    return null;
  }
}

export function createAdminOverview(select = query, now = Date.now, store?: SnapshotStore) {
  // This is the only long-running read. MySQL can count on the covering index.
  const orders = createOrderCount(async () => {
    const [row] = await select('SELECT /*+ MAX_EXECUTION_TIME(12000) */ COUNT(*) AS orders FROM orders');
    return row?.orders;
  }, now, store);

  async function overview() {
    const [counts, values] = await Promise.all([
      metric('counts', async () => (await select(`SELECT /*+ MAX_EXECUTION_TIME(1200) */
        (SELECT COUNT(*) FROM app_users) AS users,
        (SELECT COUNT(*) FROM stores) AS stores,
        (SELECT COUNT(*) FROM products) AS products,
        (SELECT COUNT(*) FROM tenants) AS tenants`))[0]),
      // Limit before filtering. SUM(DECIMAL) remains a decimal string.
      metric('order_values', () => select(`SELECT /*+ MAX_EXECUTION_TIME(1200) */ currency, SUM(total) AS amount, COUNT(*) AS eligible
        FROM (SELECT status, currency, total FROM orders ORDER BY id DESC LIMIT ?) recent
        WHERE status IN (?) GROUP BY currency ORDER BY currency`, [windowSize, eligible])),
      orders.read(),
    ]);
    return {
      users: count(counts?.users), stores: count(counts?.stores),
      products: count(counts?.products), tenants: count(counts?.tenants),
      ...orders.current(),
      order_window: windowSize,
      order_values: values?.map(({ currency, amount, eligible }) => ({
        currency, amount, eligible: count(eligible),
      })) ?? null,
    };
  }

  return { overview, orderCount: orders.read };
}
