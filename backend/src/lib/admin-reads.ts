import type { RowDataPacket } from 'mysql2';
import type { events_event_type, orders_channel, orders_status } from '../../generated/prisma/enums';
import { authDb } from './auth-db';
import type { AdminFilters } from './admin-filters';
import { createAdminOverview } from './admin-overview';
import { localSnapshot } from './admin-order-count';
import { HttpError } from './http';

type Page = { limit: number; skip: number };
type Account = { id: string; email: string; role: 'admin' | 'customer' | 'merchant'; is_active: number; created_at: Date };
type Store = { id: number; tenant_id: number; name: string; slug: string; currency: string };
type MerchantPreview = RowDataPacket & {
  store_id: number; tenant_id: number; email: string; merchant_count: string;
};
type Event = {
  id: string; tenant_id: number; store_id: number; event_type: events_event_type;
  order_id: string | null; product_id: string | null; occurred_at: Date;
};
type Order = {
  id: string; order_number: string; store_id: number; tenant_id: number; store_name: string | null;
  currency: string; status: orders_status; channel: orders_channel; total: string; subtotal: string;
  shipping_fee: string; discount: string; item_count: number; created_at: Date; updated_at: Date;
};
type Assignment = { id: number; store_id: number; tenant_id: number; store_name: string | null; store_slug: string | null };
type Product = {
  id: string; tenant_id: number; store_id: number; store_name: string | null; currency: string | null;
  sku: string; title: string; category: string; price: string; old_price: null;
  stock_qty: number; is_active: number; created_at: Date; image_url: string | null;
};

function literalPrefix(value: string) {
  return value.replace(/[=%_]/g, (character) => `=${character}`) + '%';
}

type Parameter = string | number;
type Sort = 'id_asc' | 'id_desc';

class Conditions {
  readonly clauses: string[] = [];
  readonly params: Parameter[] = [];

  add(clause: string, ...params: (Parameter | undefined)[]) {
    if (params.some((param) => param === undefined)) return;
    this.clauses.push(clause);
    this.params.push(...params as Parameter[]);
  }

  prefix(column: string, value: string | undefined) {
    this.add(`${column} LIKE ? ESCAPE '='`, value === undefined ? undefined : literalPrefix(value));
  }

  dates(column: string, { from, to }: { from?: string; to?: string }) {
    this.add(`${column} >= ?`, from && `${from} 00:00:00.000`);
    this.add(`${column} <= ?`, to && `${to} 23:59:59.999`);
  }

  where() {
    return this.clauses.length ? `WHERE ${this.clauses.join(' AND ')}` : '';
  }
}

export class AdminSearchTimeout extends HttpError {
  constructor() {
    super(503, 'This search exceeded the database time limit. Narrow your filters or use an exact ID.');
  }
}

async function selectPage<T>(page: Page, fields: string, from: string, id: string, where: Conditions, sort: Sort): Promise<T[]> {
  // The hint bounds server work even when the browser disconnects or aborts a request.
  const sql = `SELECT /*+ MAX_EXECUTION_TIME(1200) */ ${fields}
    FROM ${from} ${where.where()}
    ORDER BY ${id} ${sort === 'id_asc' ? 'ASC' : 'DESC'} LIMIT ? OFFSET ?`;
  const connection = await authDb().getConnection();
  const options = { sql, timezone: 'Z' as const };
  try {
    const [rows] = await connection.execute<(RowDataPacket & T)[]>(
      options, [...where.params, page.limit + 1, page.skip],
    );
    return rows;
  } catch (error) {
    if ([1317, 3024].includes((error as { errno: number }).errno)) throw new AdminSearchTimeout();
    throw error;
  } finally {
    // Avoid accumulating one cached statement for each combination of optional filters.
    try { connection.unprepare(options); } finally { connection.release(); }
  }
}

function accountConditions(filters: AdminFilters<'users'>) {
  const where = new Conditions();
  where.add('u.id = CAST(? AS UNSIGNED)', filters.id);
  where.prefix('u.email', filters.q);
  where.add('u.role = ?', filters.role);
  where.add('u.is_active = ?', filters.is_active === undefined ? undefined : Number(filters.is_active));
  where.dates('u.created_at', filters);
  return where;
}

const accountFields = 'u.id, u.email, u.role, u.is_active, u.created_at';

const orderSelect = {
  id: true, order_number: true, store_id: true, tenant_id: true, status: true, channel: true,
  currency: true, total: true, subtotal: true, shipping_fee: true, discount: true, item_count: true,
  created_at: true, updated_at: true,
  stores: { select: { name: true, tenant_id: true } },
} as const;

function orderOutput<T extends {
  tenant_id: number;
  stores: { name: string; tenant_id: number };
  total: { toFixed(places: number): string };
  subtotal: { toFixed(places: number): string };
  shipping_fee: { toFixed(places: number): string };
  discount: { toFixed(places: number): string };
}>(order: T) {
  const { stores, total, subtotal, shipping_fee, discount, ...fields } = order;
  return {
    ...fields,
    store_name: stores.tenant_id === fields.tenant_id ? stores.name : null,
    total: total.toFixed(2), subtotal: subtotal.toFixed(2),
    shipping_fee: shipping_fee.toFixed(2), discount: discount.toFixed(2),
  };
}

export const adminReads = {
  ...createAdminOverview(undefined, Date.now, localSnapshot),

  async numericSearch(id: string) {
    // Independent primary-key lookups in one round trip. No relationships are inferred from equal IDs.
    type Matches = {
      title: string | null; sku: string | null; order_number: string | null; status: string | null;
      total: string | null; currency: string | null; name: string | null; slug: string | null;
      email: string | null; role: string | null; event_type: string | null; store_id: number | null;
    };
    const [rows] = await authDb().execute<(RowDataPacket & Matches)[]>(`
      SELECT /*+ MAX_EXECUTION_TIME(1200) */ p.title, p.sku, o.order_number, o.status, o.total, o.currency,
        s.name, s.slug, u.email, u.role, e.event_type, e.store_id
      FROM (SELECT CAST(? AS UNSIGNED) AS id) needle
      LEFT JOIN products p ON p.id = needle.id
      LEFT JOIN orders o ON o.id = needle.id
      LEFT JOIN stores s ON s.id = needle.id
      LEFT JOIN app_users u ON u.id = needle.id
      LEFT JOIN events e ON e.id = needle.id`, [id]);
    return rows[0] as Matches;
  },

  merchants(page: Page, filters: AdminFilters<'merchants'>) {
    const where = accountConditions({ ...filters, role: 'merchant' });
    if (filters.store_id !== undefined || filters.tenant_id !== undefined) {
      const assignment = new Conditions();
      assignment.add('a.user_id = u.id');
      assignment.add('a.store_id = ?', filters.store_id);
      assignment.add('a.tenant_id = ?', filters.tenant_id);
      where.add(`EXISTS (SELECT 1 FROM merchant_assignments a ${assignment.where()})`, ...assignment.params);
    }
    return selectPage<Account & { role: 'merchant' }>(page, accountFields, 'app_users u', 'u.id', where, filters.sort ?? 'id_asc');
  },

  users(page: Page, filters: AdminFilters<'users'>) {
    return selectPage<Account>(page, accountFields, 'app_users u', 'u.id', accountConditions(filters), filters.sort ?? 'id_asc');
  },

  stores(page: Page, filters: AdminFilters<'stores'>, search?: string) {
    const where = new Conditions();
    where.add('s.id = ?', filters.id);
    where.add('s.tenant_id = ?', filters.tenant_id);
    where.add('s.currency = ?', filters.currency);
    where.prefix('s.name', filters.name);
    where.prefix('s.slug', filters.slug);
    if (search) where.add("(s.slug LIKE ? ESCAPE '=' OR s.name LIKE ? ESCAPE '=')", literalPrefix(search), literalPrefix(search));
    return selectPage<Store>(page, 's.id, s.tenant_id, s.name, s.slug, s.currency', 'stores s', 's.id', where, filters.sort ?? 'id_asc');
  },

  async withMerchants(stores: Store[]) {
    if (!stores.length) return [];
    // Batch just the visible page. Cap previews without truncating the filtered merchant directory.
    const [rows] = await authDb().query<MerchantPreview[]>(`
      SELECT /*+ MAX_EXECUTION_TIME(1200) */ store_id, tenant_id, email, merchant_count
      FROM (
        SELECT a.store_id, a.tenant_id, u.email,
          ROW_NUMBER() OVER (PARTITION BY a.store_id, a.tenant_id ORDER BY u.id) AS position_in_store,
          COUNT(*) OVER (PARTITION BY a.store_id, a.tenant_id) AS merchant_count
        FROM merchant_assignments a
        JOIN stores s ON s.id = a.store_id AND s.tenant_id = a.tenant_id
        JOIN app_users u ON u.id = a.user_id AND u.role = 'merchant'
        WHERE a.store_id IN (?)
      ) ranked WHERE position_in_store <= 2
      ORDER BY store_id, position_in_store`, [stores.map(({ id }) => id)]);
    const groups = new Map<number, MerchantPreview[]>();
    for (const row of rows) {
      const group = groups.get(row.store_id) ?? [];
      group.push(row);
      groups.set(row.store_id, group);
    }
    return stores.map((store) => {
      const group = (groups.get(store.id) ?? []).filter((row) => row.tenant_id === store.tenant_id);
      return { ...store, merchant_count: Number(group[0]?.merchant_count ?? 0), merchants: group.map(({ email }) => email) };
    });
  },

  async assignments(id: bigint, { limit, skip }: Page): Promise<Assignment[] | null> {
    const db = authDb();
    const userId = id.toString();
    const [merchants] = await db.execute<RowDataPacket[]>(
      "SELECT id FROM app_users WHERE id = CAST(? AS UNSIGNED) AND role = 'merchant'", [userId],
    );
    if (!merchants.length) return null;
    const [rows] = await db.query<(RowDataPacket & Assignment)[]>(`
      SELECT a.store_id AS id, a.store_id, a.tenant_id, s.name AS store_name, s.slug AS store_slug
      FROM merchant_assignments a
      JOIN app_users u ON u.id = a.user_id AND u.role = 'merchant'
      LEFT JOIN stores s ON s.id = a.store_id AND s.tenant_id = a.tenant_id
      WHERE a.user_id = CAST(? AS UNSIGNED)
      ORDER BY a.store_id ASC LIMIT ? OFFSET ?`, [userId, limit + 1, skip]);
    return rows;
  },

  orders(page: Page, filters: AdminFilters<'orders'>) {
    const where = new Conditions();
    where.add('o.id = CAST(? AS UNSIGNED)', filters.id);
    where.add('o.order_number = ?', filters.order_number);
    where.add('o.store_id = ?', filters.store_id);
    where.add('o.tenant_id = ?', filters.tenant_id);
    where.add('o.status = ?', filters.status);
    where.add('o.currency = ?', filters.currency);
    where.dates('o.created_at', filters);
    where.add('o.total >= CAST(? AS DECIMAL(12,2))', filters.min_total);
    where.add('o.total <= CAST(? AS DECIMAL(12,2))', filters.max_total);
    return selectPage<Order>(page, `o.id, o.order_number, o.store_id, o.tenant_id, s.name AS store_name,
      o.status, o.channel, o.currency, o.total, o.subtotal, o.shipping_fee, o.discount, o.item_count, o.created_at, o.updated_at`,
    'orders o LEFT JOIN stores s ON s.id = o.store_id AND s.tenant_id = o.tenant_id', 'o.id', where, filters.sort ?? 'id_desc');
  },

  async order(id: bigint) {
    const { prisma } = await import('./prisma');
    const row = await prisma.orders.findUnique({ where: { id }, select: orderSelect });
    return row ? orderOutput(row) : null;
  },

  async orderItems(id: bigint, { limit, skip }: Page) {
    const { prisma } = await import('./prisma');
    const order = await prisma.orders.findUnique({ where: { id }, select: { tenant_id: true } });
    if (!order) return null;
    const rows = await prisma.order_items.findMany({
      where: { order_id: id, tenant_id: order.tenant_id },
      select: { id: true, product_id: true, quantity: true, unit_price: true, line_total: true },
      orderBy: { id: 'asc' },
      take: limit + 1,
      skip,
    });
    return rows.map((row) => ({
      ...row, unit_price: row.unit_price.toFixed(2), line_total: row.line_total.toFixed(2),
    }));
  },

  products(page: Page, filters: AdminFilters<'products'>) {
    const where = new Conditions();
    where.add('p.id = CAST(? AS UNSIGNED)', filters.id);
    where.add('p.store_id = ?', filters.store_id);
    where.add('p.tenant_id = ?', filters.tenant_id);
    where.add('p.category = ?', filters.category);
    where.add('p.is_active = ?', filters.is_active === undefined ? undefined : Number(filters.is_active));
    where.prefix('p.sku', filters.sku);
    where.prefix('p.title', filters.title);
    where.add('p.price >= CAST(? AS DECIMAL(10,2))', filters.min_price);
    where.add('p.price <= CAST(? AS DECIMAL(10,2))', filters.max_price);
    where.add('p.stock_qty >= ?', filters.min_stock);
    where.add('p.stock_qty <= ?', filters.max_stock);
    if (filters.stock) where.add(filters.stock === 'in_stock' ? 'p.stock_qty > 0' : 'p.stock_qty <= 0');
    if (filters.q) {
      const prefix = literalPrefix(filters.q);
      where.add("(p.sku LIKE ? ESCAPE '=' OR p.title LIKE ? ESCAPE '=')", prefix, prefix);
    }
    return selectPage<Product>(page, `p.id, p.tenant_id, p.store_id, s.name AS store_name, s.currency,
      p.sku, p.title, p.category, p.price, NULL AS old_price, p.stock_qty, p.is_active, p.created_at, p.image_url`,
    'products p LEFT JOIN stores s ON s.id = p.store_id AND s.tenant_id = p.tenant_id', 'p.id', where, filters.sort ?? 'id_desc');
  },

  events(page: Page, filters: AdminFilters<'events'>) {
    const where = new Conditions();
    where.add('e.id = CAST(? AS UNSIGNED)', filters.id);
    where.add('e.event_type = ?', filters.event_type);
    where.add('e.store_id = ?', filters.store_id);
    where.add('e.tenant_id = ?', filters.tenant_id);
    where.add('e.product_id = CAST(? AS UNSIGNED)', filters.product_id);
    where.add('e.order_id = CAST(? AS UNSIGNED)', filters.order_id);
    where.dates('e.occurred_at', filters);
    return selectPage<Event>(page, 'e.id, e.store_id, e.tenant_id, e.event_type, e.product_id, e.order_id, e.occurred_at',
      'events e', 'e.id', where, filters.sort ?? 'id_desc');
  },
};
