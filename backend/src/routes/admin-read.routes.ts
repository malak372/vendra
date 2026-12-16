import type { Router } from 'express';
import { checkQuery, readAdminFilters, type AdminFilters } from '../lib/admin-filters';
import type { adminReads } from '../lib/admin-reads';
import { searchAdmin, searchCategories } from '../lib/admin-search';
import { bigId, HttpError, json, pageArgs, requiredString } from '../lib/http';

function pageResult<T>(rows: T[], { page, limit }: { page: number; limit: number }) {
  return { data: rows.slice(0, limit), page, limit, has_more: rows.length > limit };
}

// Registered on adminRouter after its identity and administrator-role middleware.
export function registerAdminReads(router: Router, reads: typeof adminReads) {
  function list<K extends Parameters<typeof readAdminFilters>[1], T>(
    name: K, read: (page: ReturnType<typeof pageArgs>, filters: AdminFilters<K>) => Promise<T[]>,
  ) {
    router.get(`/admin/${name}`, async (req, res) => {
      const { page, filters } = readAdminFilters(req, name);
      res.set('Cache-Control', 'no-store');
      json(res, pageResult(await read(page, filters), page));
    });
  }

  list('merchants', reads.merchants);
  list('stores', reads.stores);
  list('users', reads.users);
  list('orders', reads.orders);
  list('products', reads.products);
  list('events', reads.events);

  router.get('/admin/search', async (req, res) => {
    checkQuery(req, ['q', 'category']);
    const rawQuery = req.query.q;
    const q = requiredString(rawQuery, 'q', 190);
    if (typeof rawQuery !== 'string' || rawQuery.length > 190 || (q.length < 3 && !/^\d+$/.test(q))) {
      throw new HttpError(400, 'Enter at least three characters or an exact numeric ID');
    }
    const category = searchCategories.find((key) => key === req.query.category);
    if (req.query.category !== undefined && category === undefined) throw new HttpError(400, 'Invalid category');
    res.set('Cache-Control', 'no-store');
    json(res, { groups: await searchAdmin(reads, q, category) });
  });

  router.get('/admin/merchants/:id/assignments', async (req, res) => {
    checkQuery(req, ['page', 'limit']);
    const page = pageArgs(req);
    const rows = await reads.assignments(bigId(req.params.id), page);
    if (!rows) throw new HttpError(404, 'Merchant not found');
    json(res, pageResult(rows, page));
  });

  router.get('/admin/orders/:id', async (req, res) => {
    checkQuery(req, []);
    const order = await reads.order(bigId(req.params.id));
    if (!order) throw new HttpError(404, 'Order not found');
    json(res, { data: order });
  });

  router.get('/admin/orders/:id/items', async (req, res) => {
    checkQuery(req, ['page', 'limit']);
    const page = pageArgs(req);
    const rows = await reads.orderItems(bigId(req.params.id), page);
    if (!rows) throw new HttpError(404, 'Order not found');
    json(res, pageResult(rows, page));
  });
}
