import type { RowDataPacket } from 'mysql2';
import type { orders_status } from '../../generated/prisma/enums';
import { authDb } from './auth-db';

type Page = { limit: number; skip: number };
type OrderFilters = { status?: orders_status; storeId?: number; from?: Date; to?: Date };
type ProductFilters = { q?: string; storeId?: number; category?: string; active?: boolean };
type Merchant = { id: string; email: string; role: 'merchant'; is_active: number; created_at: Date };
type Assignment = { id: number; store_id: number; tenant_id: number; store_name: string | null; store_slug: string | null };
type Product = {
  id: string; tenant_id: number; store_id: number; store_name: string | null; currency: string | null;
  sku: string; title: string; category: string; price: string; old_price: string | null;
  stock_qty: number; is_active: number; created_at: Date;
};

function literalPrefix(value: string) {
  return value.replace(/[=%_]/g, (character) => `=${character}`) + '%';
}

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
  async merchants({ limit, skip }: Page, search?: string): Promise<Merchant[]> {
    const prefix = search ? literalPrefix(search) : null;
    const [rows] = await authDb().query<(RowDataPacket & Merchant)[]>(`
      SELECT id, email, role, is_active, created_at
      FROM app_users
      WHERE role = 'merchant' ${prefix ? "AND email LIKE ? ESCAPE '='" : ''}
      ORDER BY id ASC LIMIT ? OFFSET ?`, prefix ? [prefix, limit + 1, skip] : [limit + 1, skip]);
    return rows;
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

  async orders({ limit, skip }: Page, filters: OrderFilters) {
    const { prisma } = await import('./prisma');
    const rows = await prisma.orders.findMany({
      where: {
        status: filters.status,
        store_id: filters.storeId,
        created_at: filters.from || filters.to ? { gte: filters.from, lte: filters.to } : undefined,
      },
      select: orderSelect,
      orderBy: { id: 'desc' },
      take: limit + 1,
      skip,
    });
    return rows.map(orderOutput);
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

  async products({ limit, skip }: Page, filters: ProductFilters): Promise<Product[]> {
    const conditions: string[] = [];
    const params: (string | number)[] = [];
    if (filters.storeId !== undefined) {
      conditions.push('p.store_id = ?');
      params.push(filters.storeId);
    }
    if (filters.category) {
      conditions.push('p.category = ?');
      params.push(filters.category);
    }
    if (filters.active !== undefined) {
      conditions.push('p.is_active = ?');
      params.push(filters.active ? 1 : 0);
    }
    if (filters.q) {
      conditions.push("(p.sku LIKE ? ESCAPE '=' OR p.title LIKE ? ESCAPE '=')");
      const prefix = literalPrefix(filters.q);
      params.push(prefix, prefix);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await authDb().query<(RowDataPacket & Product)[]>(`
      SELECT p.id, p.tenant_id, p.store_id, s.name AS store_name, s.currency,
             p.sku, p.title, p.category, p.price, p.old_price, p.stock_qty, p.is_active, p.created_at
      FROM products p
      LEFT JOIN stores s ON s.id = p.store_id AND s.tenant_id = p.tenant_id
      ${where}
      ORDER BY p.id DESC LIMIT ? OFFSET ?`, [...params, limit + 1, skip]);
    return rows;
  },
};
