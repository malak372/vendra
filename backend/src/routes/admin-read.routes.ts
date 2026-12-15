import type { Request, Router } from 'express';
import { orders_status } from '../../generated/prisma/enums';
import { bigId, HttpError, integer, json, optionalString, pageArgs } from '../lib/http';
import type { adminReads } from '../lib/admin-reads';

function listArgs(req: Request, filters: string[] = []) {
  checkQuery(req, ['page', 'limit', ...filters]);
  return pageArgs(req);
}

function checkQuery(req: Request, allowed: string[]) {
  if (Object.keys(req.query).some((key) => !allowed.includes(key))) {
    throw new HttpError(400, 'Unsupported query parameter');
  }
}

function storeId(value: unknown) {
  return value === undefined ? undefined : integer(value, 'store_id', 1, 4_294_967_295);
}

function date(value: unknown, name: string) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) {
    throw new HttpError(400, `Invalid ${name}`);
  }
  const day = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== value) {
    throw new HttpError(400, `Invalid ${name}`);
  }
  return day;
}

function pageResult<T>(rows: T[], { page, limit }: { page: number; limit: number }) {
  return { data: rows.slice(0, limit), page, limit, has_more: rows.length > limit };
}

// Registered on adminRouter after its identity and administrator-role middleware.
export function registerAdminReads(router: Router, reads: typeof adminReads) {
  router.get('/admin/merchants', async (req, res) => {
    const page = listArgs(req, ['q']);
    const q = optionalString(req.query.q, 'q', 190);
    json(res, pageResult(await reads.merchants(page, q), page));
  });

  router.get('/admin/merchants/:id/assignments', async (req, res) => {
    const page = listArgs(req);
    const id = bigId(req.params.id);
    const rows = await reads.assignments(id, page);
    if (!rows) throw new HttpError(404, 'Merchant not found');
    json(res, pageResult(rows, page));
  });

  router.get('/admin/orders', async (req, res) => {
    const page = listArgs(req, ['status', 'store_id', 'from', 'to']);
    const status = optionalString(req.query.status, 'status', 20);
    if (status !== undefined && !Object.hasOwn(orders_status, status)) {
      throw new HttpError(400, 'Invalid status');
    }
    const from = date(req.query.from, 'from');
    const to = date(req.query.to, 'to');
    if (from && to && from > to) throw new HttpError(400, 'From date must be on or before To date');
    to?.setUTCHours(23, 59, 59, 999);
    const rows = await reads.orders(page, {
      status: status as orders_status | undefined, storeId: storeId(req.query.store_id), from, to,
    });
    json(res, pageResult(rows, page));
  });

  router.get('/admin/orders/:id', async (req, res) => {
    checkQuery(req, []);
    const order = await reads.order(bigId(req.params.id));
    if (!order) throw new HttpError(404, 'Order not found');
    json(res, { data: order });
  });

  router.get('/admin/orders/:id/items', async (req, res) => {
    const page = listArgs(req);
    const rows = await reads.orderItems(bigId(req.params.id), page);
    if (!rows) throw new HttpError(404, 'Order not found');
    json(res, pageResult(rows, page));
  });

  router.get('/admin/products', async (req, res) => {
    const page = listArgs(req, ['q', 'store_id', 'category', 'is_active']);
    const active = req.query.is_active;
    if (active !== undefined && active !== 'true' && active !== 'false') {
      throw new HttpError(400, 'Invalid is_active');
    }
    const rows = await reads.products(page, {
      q: optionalString(req.query.q, 'q', 100),
      category: optionalString(req.query.category, 'category', 60),
      storeId: storeId(req.query.store_id),
      active: active === undefined ? undefined : active === 'true',
    });
    json(res, pageResult(rows, page));
  });
}
