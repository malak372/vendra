import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import express, { Router, type ErrorRequestHandler } from 'express';
import { adminReads } from '../src/lib/admin-reads';
import { authDb, closeAuthDb } from '../src/lib/auth-db';
import { HttpError } from '../src/lib/http';
import { requireIdentity, requireRole } from '../src/lib/sessions';
import { registerAdminReads } from '../src/routes/admin-read.routes';

type Reads = Parameters<typeof registerAdminReads>[1];
const orderId = 18446744073709551615n;
const timestamp = new Date('2026-12-10T12:30:00.000Z');
const order: NonNullable<Awaited<ReturnType<Reads['order']>>> = {
  id: orderId, order_number: 'TEST', store_id: 1, tenant_id: 2, store_name: 'Test store',
  status: 'paid', channel: 'web', currency: 'USD', total: '9999999999.99',
  subtotal: '9999999999.99', shipping_fee: '0.00', discount: '0.00',
  item_count: 1, created_at: timestamp, updated_at: timestamp,
};
const assignment = { id: 1, store_id: 1, tenant_id: 2, store_name: null, store_slug: null };
const product = {
  id: orderId.toString(), price: '0.10', currency: 'GBP', stock_qty: 0, is_active: 0,
  old_price: null, store_id: 1, tenant_id: 2, store_name: 'Test store', sku: 'TEST', title: 'Test',
  category: 'Coffee', created_at: timestamp,
};
let readCount = 0;
const reads: Reads = {
  async merchants(page, q) {
    readCount++;
    assert.equal(q, 'owner_');
    assert.deepEqual(page, { page: 101, limit: 100, skip: 10000 });
    return Array.from({ length: page.limit + 1 }, (_, index) => ({
      id: String(index + 1), role: 'merchant', is_active: 1,
      email: `owner_${index}@example.test`, created_at: timestamp,
    }));
  },
  async assignments(id) {
    readCount++;
    return id === orderId ? [assignment] : null;
  },
  async orders(page, filters) {
    readCount++;
    assert.deepEqual(page, { page: 2, limit: 20, skip: 20 });
    assert.deepEqual(filters, {
      status: 'paid', storeId: 4294967295,
      from: new Date('2024-02-29T00:00:00Z'), to: new Date('2024-02-29T23:59:59.999Z'),
    });
    return [order];
  },
  async order(id) {
    readCount++;
    return id === orderId ? order : null;
  },
  async orderItems(id) {
    readCount++;
    return id === orderId ? [{ id: orderId - 1n, product_id: orderId, quantity: 1, unit_price: '0.10', line_total: '0.10' }] : null;
  },
  async products(page, filters) {
    readCount++;
    assert.deepEqual(page, { page: 1, limit: 20, skip: 0 });
    assert.deepEqual(filters, { q: 'A_%=', storeId: 1, category: 'Coffee', active: false });
    return [product];
  },
};

const app = express();
const router = Router();
router.use('/admin', (req, res, next) => {
  // Tests supply the result of a verified session without creating a Redis session.
  const role = req.get('x-test-role');
  if (role) {
    res.locals.identity = { id: 1, email: 'fixture@example.test', role };
    next();
  } else {
    return requireIdentity(req, res, next);
  }
}, requireRole('admin'));
registerAdminReads(router, reads);
app.use('/api', router);
const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  res.status(error instanceof HttpError ? error.status : 500).json({ error: error.message });
};
app.use(handleError);

let server: ReturnType<typeof app.listen>;
let origin: string;
before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  origin = `http://127.0.0.1:${address.port}/api/admin`;
});
after(() => server?.close());

function get(path: string, role = 'admin') {
  return fetch(origin + path, { headers: role ? { 'x-test-role': role } : {} });
}

test('production mounts the read routes behind the existing admin guard', () => {
  const admin = readFileSync(new URL('../src/routes/admin.routes.ts', import.meta.url), 'utf8');
  const application = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8');
  assert.match(admin, /adminRouter\.use\('\/admin', requireIdentity, requireRole\('admin'\)\);\s*registerAdminReads\(adminRouter, adminReads\)/);
  assert.match(application, /app\.use\('\/api',adminRouter\)/);
});

test('all new read routes reject missing sessions and non-admin users before querying', async () => {
  const beforeReads = readCount;
  for (const route of [
    '/merchants', '/merchants/1/assignments', '/orders', '/orders/1', '/orders/1/items', '/products',
  ]) {
    assert.equal((await get(route, '')).status, 401);
    assert.equal((await get(route, 'customer')).status, 403);
    assert.equal((await get(route, 'merchant')).status, 403);
  }
  assert.equal(readCount, beforeReads);
});

test('invalid queries, dates and identifiers are rejected before querying', async () => {
  const beforeReads = readCount;
  for (const route of [
    '/merchants?page=0', '/merchants?limit=101', '/merchants?page=102&limit=100',
    '/merchants?q=one&q=two', '/merchants?role=admin', '/merchants/0/assignments',
    '/orders?status=toString', '/orders?store_id=4294967296', '/orders?from=2026-02-29',
    '/orders?from=2026-12-31&to=2026-12-01', '/orders?to=2026-12-01T00%3A00%3A00Z',
    '/orders/18446744073709551616', '/orders/1?customer=true', '/orders/0/items',
    '/products?is_active=yes', '/products?store_id=1&store_id=2', '/products?sort=id',
  ]) {
    assert.equal((await get(route)).status, 400, route);
  }
  assert.equal(readCount, beforeReads);
});

test('lists trim lookahead and keep the shared pagination envelope', async () => {
  const response = await get('/merchants?page=101&limit=100&q=owner_');
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.data.length, 100);
  assert.equal(body.page, 101);
  assert.equal(body.limit, 100);
  assert.equal(body.has_more, true);
});

test('orders and line items serialize exact IDs, timestamps and money without customer fields', async () => {
  const list = await get('/orders?page=2&status=paid&store_id=4294967295&from=2024-02-29&to=2024-02-29');
  assert.equal(list.status, 200);
  const body = await list.json();
  const serialized = { ...order, id: orderId.toString(), created_at: timestamp.toISOString(), updated_at: timestamp.toISOString() };
  assert.deepEqual(body, { data: [serialized], page: 2, limit: 20, has_more: false });
  const detail = await get(`/orders/${orderId}`);
  assert.equal(detail.status, 200);
  assert.deepEqual(await detail.json(), { data: serialized });
  const items = await get(`/orders/${orderId}/items`);
  assert.equal(items.status, 200);
  assert.deepEqual((await items.json()).data, [
    { id: '18446744073709551614', product_id: orderId.toString(), quantity: 1, unit_price: '0.10', line_total: '0.10' },
  ]);
});

test('assignments preserve unresolved mappings, and missing parent records return 404', async () => {
  const response = await get(`/merchants/${orderId}/assignments`);
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).data, [assignment]);
  for (const route of ['/merchants/1/assignments', '/orders/1', '/orders/1/items']) {
    assert.equal((await get(route)).status, 404);
  }
});

test('products forward the inactive filter and preserve empty stock and decimal strings', async () => {
  const response = await get('/products?q=A_%25%3D&store_id=1&category=Coffee&is_active=false');
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).data, [{ ...product, created_at: timestamp.toISOString() }]);
});

test('products query keeps the compatibility field without selecting a missing column', async (t) => {
  const originalEnv = process.env;
  process.env = { ...originalEnv, DATABASE_URL: 'mysql://test@127.0.0.1/shopdb', AUTH_DATABASE_URL: '' };
  t.after(async () => {
    process.env = originalEnv;
    await closeAuthDb();
  });

  const query = t.mock.method(authDb(), 'query', async (sql: string, params: unknown[]) => {
    assert.doesNotMatch(sql, /\bp\.old_price\b/i);
    assert.match(sql, /\bNULL AS old_price\b/i);
    assert.match(sql, /LEFT JOIN stores s ON s\.id = p\.store_id AND s\.tenant_id = p\.tenant_id/);
    assert.deepEqual(params, [1, 'Coffee', 0, 'A=_=%==%', 'A=_=%==%', 21, 20]);
    return [[product], []];
  });

  const rows = await adminReads.products({ limit: 20, skip: 20 }, {
    q: 'A_%=', storeId: 1, category: 'Coffee', active: false,
  });
  assert.equal(query.mock.callCount(), 1);
  assert.deepEqual(rows, [product]);
});
