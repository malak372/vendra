import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import express, { Router, type ErrorRequestHandler } from 'express';
import { adminReads, AdminSearchTimeout } from '../src/lib/admin-reads';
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
  category: 'Coffee', created_at: timestamp, image_url: '/images/test.webp',
};
let readCount = 0;
const reads: Reads = {
  async orderCount() {
    readCount++;
    return { orders: 9, orders_as_of: timestamp.toISOString(), orders_retry_at: null, orders_refreshing: false };
  },
  async numericSearch(id) {
    readCount++;
    assert.ok(id === orderId.toString() || id === '27');
    return {
      title: 'Test', sku: 'TEST', order_number: 'TEST', status: 'paid', total: '9999999999.99', currency: 'USD',
      name: null, slug: null, email: 'owner@example.test', role: id === '27' ? 'customer' : 'merchant',
      event_type: 'order_placed', store_id: 1,
    };
  },
  async overview() {
    readCount++;
    return {
      users: 4, products: 5, orders: 9, stores: 1, tenants: 1, orders_as_of: timestamp.toISOString(), orders_retry_at: null,
      orders_refreshing: false,
      order_window: 1000, order_values: [{ currency: 'ILS', amount: '1234.50', eligible: 2 }],
    };
  },
  async withMerchants(stores) {
    readCount++;
    return stores.map((store) => ({ ...store, merchant_count: 0, merchants: [] }));
  },
  async merchants(page, filters) {
    readCount++;
    if (page.limit === 5) {
      assert.deepEqual(filters, { id: orderId.toString() });
      return [{ id: orderId.toString(), role: 'merchant', is_active: 0, email: 'owner@example.test', created_at: timestamp }];
    }
    assert.deepEqual(filters, { q: 'owner_', is_active: false, store_id: 1, tenant_id: 2 });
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
    if (page.limit === 5) {
      if (filters.order_number === 'MISSING') throw new AdminSearchTimeout();
      assert.ok(filters.id === orderId.toString() || filters.order_number === 'TEST');
      return [{ ...order, id: orderId.toString() }];
    }
    assert.deepEqual(page, { page: 2, limit: 20, skip: 20 });
    assert.deepEqual(filters, {
      status: 'paid', store_id: 4294967295, tenant_id: 2, order_number: 'TEST', currency: 'USD',
      from: '2024-02-29', to: '2024-02-29', min_total: '9999999999.98', max_total: '9999999999.99',
    });
    return [{ ...order, id: orderId.toString() }];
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
    if (page.limit === 5) {
      assert.deepEqual(filters, { id: orderId.toString() });
      return Array.from({ length: 6 }, (_, index) => ({ ...product, id: (orderId - BigInt(index)).toString() }));
    }
    assert.deepEqual(page, { page: 1, limit: 20, skip: 0 });
    assert.deepEqual(filters, { q: 'A_%=', store_id: 1, category: 'Coffee', is_active: false, min_stock: 0, stock: 'out_of_stock' });
    return [product];
  },
  async stores(page, filters) {
    readCount++;
    assert.deepEqual(page, { page: 3, limit: 20, skip: 40 });
    assert.deepEqual(filters, { name: 'Harbor', slug: 'harbor', currency: 'GBP', tenant_id: 2, sort: 'id_desc' });
    return [{ id: 1, name: 'Harbor', slug: 'harbor', tenant_id: 2, currency: 'GBP' }];
  },
  async users(page, filters) {
    readCount++;
    if (page.limit === 5) {
      assert.deepEqual(filters, { id: orderId.toString() });
    } else {
      assert.deepEqual(filters, { id: orderId.toString(), q: 'owner', role: 'merchant', is_active: false, from: '2024-01-01', to: '2024-01-31' });
    }
    return [{ id: orderId.toString(), email: 'owner@example.test', role: 'merchant', is_active: 0, created_at: timestamp }];
  },
  async events(page, filters) {
    readCount++;
    if (page.limit === 5) assert.deepEqual(filters, { id: orderId.toString() });
    else assert.deepEqual(filters, { event_type: 'order_placed', store_id: 1, tenant_id: 2, order_id: orderId.toString(), product_id: '3', from: '2024-01-01' });
    return [{ id: orderId.toString(), store_id: 1, tenant_id: 2, event_type: 'order_placed', order_id: orderId.toString(), product_id: '3', occurred_at: timestamp }];
  },
};

const app = express();
const router = Router();
router.use('/admin', (req, res, next) => {
  res.locals.adminStarted = performance.now();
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
    '/stores', '/users', '/events', '/search?q=abcd', '/overview', '/overview/orders',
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
    '/orders?min_total=0', '/orders?store_id=1&min_total=1.01&max_total=1.00', '/orders?min_total=1e7&store_id=1',
    '/products?min_price=100000000.00', '/products?min_stock=3&max_stock=2', '/products?stock=0',
    '/stores?currency=EU', '/users?role=password', '/events?event_type=toString', '/events?product_id=18446744073709551616',
    '/search?q=ab', '/search?q=abc&q=def', '/search?q=abc&category=reports', `/search?q=${'a'.repeat(191)}`,
    '/stores?sort=id_desc%3BSELECT%201', '/overview?status=paid', '/stores?is_active=true', '/merchants?approval=pending',
    '/overview/orders?refresh=true', '/search?q=18446744073709551616',
  ]) {
    assert.equal((await get(route)).status, 400, route);
  }
  assert.equal(readCount, beforeReads);
});

test('admin overview returns only the server metrics and disallows HTTP caching', async () => {
  const response = await get('/overview');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), await reads.overview());
});

test('count polling returns only the snapshot and supports admin timing without another overview', async () => {
  const before = readCount;
  const response = await get('/overview/orders');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.match(response.headers.get('server-timing')!, /^admin;dur=\d+\.\d$/);
  assert.equal(readCount, before + 1);
  assert.deepEqual(await response.json(), await reads.orderCount());
});

test('lists trim lookahead and keep the shared pagination envelope', async () => {
  const response = await get('/merchants?page=101&limit=100&q=owner_&is_active=false&store_id=1&tenant_id=2');
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.data.length, 100);
  assert.equal(body.page, 101);
  assert.equal(body.limit, 100);
  assert.equal(body.has_more, true);
});

test('orders and line items serialize exact IDs, timestamps and money without customer fields', async () => {
  const list = await get('/orders?page=2&status=paid&store_id=4294967295&tenant_id=2&order_number=TEST&currency=usd&from=2024-02-29&to=2024-02-29&min_total=9999999999.98&max_total=9999999999.99');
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
  const response = await get('/products?q=A_%25%3D&store_id=1&category=Coffee&is_active=false&min_stock=0&stock=out_of_stock');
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

  const execute = t.mock.fn(async ({ sql }: { sql: string }, params: unknown[]) => {
    assert.doesNotMatch(sql, /\bp\.old_price\b/i);
    assert.doesNotMatch(sql, /\bp\.description\b/i);
    assert.match(sql, /\bp\.image_url\b/i);
    assert.match(sql, /\bNULL AS old_price\b/i);
    assert.match(sql, /LEFT JOIN stores s ON s\.id = p\.store_id AND s\.tenant_id = p\.tenant_id/);
    assert.match(sql, /MAX_EXECUTION_TIME\(1200\)/);
    assert.match(sql, /ORDER BY p\.id ASC LIMIT \? OFFSET \?/);
    assert.match(sql, /p\.price >= CAST\(\? AS DECIMAL\(10,2\)\)/);
    assert.match(sql, /p\.stock_qty <= 0/);
    assert.ok(!sql.includes("' OR 1=1"));
    assert.deepEqual(params, [1, 'Coffee', 0, '0.10', "A=_=%==' OR 1==1%", "A=_=%==' OR 1==1%", 21, 20]);
    return [[product], []];
  });
  const unprepare = t.mock.fn();
  const release = t.mock.fn();
  t.mock.method(authDb(), 'getConnection', async () => ({ execute, unprepare, release }) as unknown as Awaited<ReturnType<ReturnType<typeof authDb>['getConnection']>>);

  const rows = await adminReads.products({ limit: 20, skip: 20 }, {
    q: "A_%=' OR 1=1", store_id: 1, category: 'Coffee', is_active: false, min_price: '0.10', stock: 'out_of_stock', sort: 'id_asc',
  });
  assert.equal(execute.mock.callCount(), 1);
  assert.equal(unprepare.mock.callCount(), 1);
  assert.equal(release.mock.callCount(), 1);
  assert.deepEqual(rows, [product]);
});

test('store, user and activity filters are forwarded with consistent pagination and IDs', async () => {
  const stores = await get('/stores?page=3&name=Harbor&slug=harbor&tenant_id=2&currency=gbp&sort=id_desc');
  assert.equal(stores.status, 200);
  assert.deepEqual(await stores.json(), {
    data: [{ id: 1, name: 'Harbor', slug: 'harbor', tenant_id: 2, currency: 'GBP', merchant_count: 0, merchants: [] }],
    page: 3, limit: 20, has_more: false,
  });
  const users = await get(`/users?id=${orderId}&q=owner&role=merchant&is_active=false&from=2024-01-01&to=2024-01-31`);
  assert.equal(users.status, 200);
  assert.equal((await users.json()).data[0].id, orderId.toString());
  const events = await get(`/events?event_type=order_placed&store_id=1&tenant_id=2&order_id=${orderId}&product_id=3&from=2024-01-01`);
  assert.equal(events.status, 200);
  assert.deepEqual((await events.json()).data[0], {
    id: orderId.toString(), store_id: 1, tenant_id: 2, event_type: 'order_placed', order_id: orderId.toString(), product_id: '3', occurred_at: timestamp.toISOString(),
  });
});

test('global ID search normalizes IDs and never labels a customer as a merchant', async () => {
  const { groups } = await (await get('/search?q=00027')).json();
  assert.deepEqual(groups[3], { category: 'merchants', results: [], unavailable: false });
  assert.deepEqual(groups[4].results, [{ id: '27', label: 'owner@example.test', detail: 'customer' }]);
  assert.deepEqual(groups[2].results, []);
});

test('global search bounds each group, routes numeric IDs and isolates slow categories', async () => {
  const before = readCount;
  const response = await get(`/search?q=${orderId}`);
  assert.equal(readCount, before + 1);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const { groups } = await response.json();
  assert.deepEqual(groups.map(({ category, results }: { category: string; results: unknown[] }) => [category, results.length]), [
    ['products', 1], ['orders', 1], ['stores', 0], ['merchants', 1], ['users', 1], ['activity', 1],
  ]);
  assert.equal(groups[1].results[0].detail, 'paid · 9999999999.99 USD');
  const scopedProducts = await get(`/search?q=${orderId}&category=products`);
  assert.equal((await scopedProducts.json()).groups[0].results.length, 5);
  assert.deepEqual(groups[4].results[0], { id: orderId.toString(), label: 'owner@example.test', detail: 'merchant' });
  const scoped = await get('/search?q=TEST&category=orders');
  assert.equal(scoped.status, 200);
  assert.equal((await scoped.json()).groups[0].results[0].id, orderId.toString());
  const slow = await get('/search?q=MISSING&category=orders');
  assert.equal(slow.status, 200);
  assert.deepEqual((await slow.json()).groups, [{ category: 'orders', results: [], unavailable: true }]);
});
