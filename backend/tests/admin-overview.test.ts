import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAdminOverview, warmDashboardPool } from '../src/lib/admin-overview';
import { adminReads } from '../src/lib/admin-reads';
import { authDb, closeAuthDb } from '../src/lib/auth-db';

import { setImmediate as tick } from 'node:timers/promises';
import { createOrderCount, snapshotFile, type SnapshotStore } from '../src/lib/admin-order-count';

const counts = { users: '7', stores: '0', products: 21, tenants: 3 };

test('overview keeps money per currency, excludes ineligible states and uses an exact bounded count', async () => {
  const statements: string[] = [];
  const { overview, orderCount } = createAdminOverview(async (sql, params) => {
    statements.push(sql);
    if (sql.includes('app_users')) {
      for (const table of ['app_users', 'products', 'stores', 'tenants']) assert.ok(sql.includes(`COUNT(*) FROM ${table}`));
      assert.doesNotMatch(sql, /customers/);
      return [counts];
    }
    if (sql.includes('SUM')) {
      assert.match(sql, /SUM\(total\) AS amount/);
      assert.match(sql, /ORDER BY id DESC LIMIT \?\) recent\s+WHERE status IN \(\?\) GROUP BY currency ORDER BY currency/);
      assert.deepEqual(params, [1000, ['paid', 'fulfilled', 'shipped', 'delivered']]);
      return [{ currency: 'ILS', amount: '9999999999990.01', eligible: '999' }, { currency: 'USD', amount: '0.10', eligible: '1' }];
    }
    return [{ orders: '7301912' }];
  }, () => 0);
  const data = await overview();
  await tick();
  assert.equal(statements.length, 3);
  assert.ok(statements.every((sql) => sql.startsWith('SELECT /*+ MAX_EXECUTION_TIME(')));
  assert.ok(statements.includes('SELECT /*+ MAX_EXECUTION_TIME(12000) */ COUNT(*) AS orders FROM orders'));
  assert.doesNotMatch(statements.join(' '), /AUTO_INCREMENT|MAX\(id\)|TABLE_ROWS|6000000|cancelled|pending|refunded|payments/i);
  assert.deepEqual({ ...data, ...await orderCount() }, {
    users: 7, stores: 0, products: 21, tenants: 3, orders: 7301912, orders_as_of: new Date(0).toISOString(),
    orders_retry_at: null, orders_refreshing: false, order_window: 1000, order_values: [
      { currency: 'ILS', amount: '9999999999990.01', eligible: 999 }, { currency: 'USD', amount: '0.10', eligible: 1 },
    ],
  });
});

test('cold requests finish independently of one pending count and accept a real zero', async () => {
  let complete!: (n: number) => void;
  const pending = new Promise<number>((resolve) => { complete = resolve; });
  let calls = 0;
  const { overview, orderCount } = createAdminOverview(async (sql) => {
    if (sql.includes('app_users')) return [counts];
    if (sql.includes('SUM')) return [];
    calls++;
    return [{ orders: await pending }];
  });
  const [first, second, poll] = await Promise.all([overview(), overview(), orderCount()]);
  assert.equal(first.orders, null);
  assert.equal(first.users, 7);
  assert.deepEqual(second.order_values, []);
  assert.equal(second.orders_refreshing, true);
  assert.equal(poll.orders_refreshing, true);
  complete(0);
  await tick();
  assert.equal((await overview()).orders, 0);
  assert.equal((await orderCount()).orders_refreshing, false);
  assert.equal(calls, 1);
});

test('startup returns before the count, shares the pending scan and restores it on restart', async () => {
  let saved: unknown;
  const store: SnapshotStore = {
    async load() { return saved; },
    async save(value) { saved = value; },
  };
  let resolve!: (value: number) => void;
  const result = new Promise<number>((finish) => { resolve = finish; });
  let calls = 0;
  const start = () => createAdminOverview(async (sql) => {
    assert.match(sql, /COUNT\(\*\) AS orders FROM orders/);
    calls++;
    return [{ orders: await result }];
  }, () => 1000, store);
  const server = start();
  const cold = await server.orderCount('startup');
  assert.equal(cold.orders_refreshing, true);
  assert.equal(cold.orders, null);
  assert.deepEqual(await server.orderCount(), cold);
  resolve(42);
  await tick();
  const warm = await server.orderCount();
  assert.equal(warm.orders, 42);
  assert.equal(warm.orders_as_of, new Date(1000).toISOString());
  assert.deepEqual(await start().orderCount('startup'), warm);
  assert.equal(calls, 1);
});

test('a closed tunnel at startup allows a request to retry, but a timed out scan still backs off', async () => {
  for (const code of ['ECONNREFUSED', 'ER_QUERY_TIMEOUT']) {
    let calls = 0;
    const cache = createOrderCount(async () => {
      if (++calls === 1) throw Object.assign(new Error('unavailable'), { code });
      return 17;
    }, () => 100);
    await cache.read('startup');
    await tick();
    await cache.read();
    await tick();
    const refused = code === 'ECONNREFUSED';
    assert.equal(calls, refused ? 2 : 1);
    assert.equal(cache.current().orders, refused ? 17 : null);
    assert.equal(cache.current().orders_retry_at, refused ? null : new Date(300100).toISOString());
  }
});

test('startup warms only the parallel dashboard slots, releasing every successful checkout', async () => {
  for (const counting of [true, false]) {
    let checkedOut = 0;
    let released = 0;
    const warming = warmDashboardPool(counting, async () => {
      checkedOut++;
      return { release() { released++; } };
    });
    assert.equal(checkedOut, counting ? 2 : 3);
    await warming;
    assert.equal(released, checkedOut);
  }
  let tries = 0;
  let released = 0;
  await assert.rejects(warmDashboardPool(false, async () => {
    if (++tries === 2) throw new Error('offline');
    return { release() { released++; } };
  }), /offline/);
  assert.equal(released, 2);
});

test('one refresh serves stale data with its original timestamp then replaces it', async () => {
  let now = 100;
  let calls = 0;
  const cache = createOrderCount(async () => ++calls, () => now);
  await cache.read();
  await tick();
  const first = cache.current();
  assert.equal(first.orders, 1);
  now += 899999;
  assert.deepEqual(await cache.read(), first);
  now++;
  const [a, b] = await Promise.all([cache.read(), cache.read()]);
  assert.deepEqual(a, { ...first, orders_refreshing: true });
  assert.deepEqual(a, b);
  await tick();
  assert.equal(cache.current().orders, 2);
  assert.equal(cache.current().orders_as_of, new Date(now).toISOString());
  assert.equal(calls, 2);
});

test('failed background count backs off, retains a valid snapshot and drops expired results', async () => {
  let now = 0;
  let calls = 0;
  const cache = createOrderCount(async () => {
    if (++calls === 1) return '12';
    throw { errno: 3024 };
  }, () => now);
  await cache.read();
  await tick();
  now = 900000;
  await cache.read();
  await tick();
  assert.equal((await cache.read()).orders, 12);
  assert.equal(cache.current().orders_retry_at, new Date(1200000).toISOString());
  assert.equal(calls, 2);
  now = 3600000;
  assert.equal((await cache.read()).orders, null);
  await tick();
  assert.equal(cache.current().orders_as_of, null);
  assert.equal(calls, 3);
});

test('unavailable metrics fail independently and invalid counts never become zero', async () => {
  const { overview } = createAdminOverview(async (sql) => {
    if (sql.includes('app_users')) return [{ ...counts, tenants: '9007199254740993' }];
    if (sql.includes('SUM')) throw { errno: 3024 };
    throw { errno: 1317 };
  }, () => 0);
  await overview();
  await tick();
  const result = await overview();
  assert.equal(result.orders, null);
  assert.equal(result.orders_retry_at, new Date(300000).toISOString());
  assert.equal(result.users, 7);
  assert.equal(result.tenants, null);
  assert.equal(result.order_values, null);
  const partial = createAdminOverview(async (sql) => {
    if (sql.includes('app_users')) throw new Error('unavailable');
    return sql.includes('SUM') ? [] : [{ orders: '-3' }];
  });
  const other = await partial.overview();
  await tick();
  assert.equal(other.users, null);
  assert.deepEqual(other.order_values, []);
  assert.equal((await partial.orderCount()).orders, null);
});

test('restart restores only aggregate and timestamp, with a distinct path for each target', async () => {
  let saved: unknown;
  let calls = 0;
  const store: SnapshotStore = {
    async load() { return saved; },
    async save(value) { saved = value; },
  };
  const start = () => createOrderCount(async () => ++calls, () => 42, store);
  await start().read();
  await tick();
  assert.deepEqual(saved, { orders: 1, orders_as_of: new Date(42).toISOString() });
  assert.equal((await start().read()).orders, 1);
  assert.equal(calls, 1);
  saved = { orders: 99, orders_as_of: new Date(100).toISOString() };
  assert.equal((await start().read()).orders, null);
  await tick();
  assert.equal(calls, 2);
  const target = (name: string) => snapshotFile(['mysql:', '', 'localhost', name].join('/')).href;
  assert.notEqual(target('shopdb'), target('shopdb_full'));
});

test('local cache errors do not break a successful in-memory read', async () => {
  const fail = async () => { throw new Error('disk unavailable'); };
  const cache = createOrderCount(async () => 94, () => 0, { load: fail, save: fail });
  await cache.read();
  await tick();
  assert.equal((await cache.read()).orders, 94);
});

test('one tenant-aware batch previews multiple, single and missing assignments without losing store order', async (t) => {
  const originalEnv = process.env;
  process.env = { ...originalEnv, DATABASE_URL: 'mysql://fixture@127.0.0.1:1/fixture', AUTH_DATABASE_URL: '' };
  t.after(async () => {
    process.env = originalEnv;
    await closeAuthDb();
  });
  const query = t.mock.method(authDb(), 'query', async (sql: string, params: unknown[]) => {
    assert.match(sql, /s.id = a.store_id AND s.tenant_id = a.tenant_id/);
    assert.match(sql, /u.id = a.user_id AND u.role = 'merchant'/);
    assert.match(sql, /PARTITION BY a.store_id, a.tenant_id ORDER BY u.id/);
    assert.match(sql, /WHERE a.store_id IN \(\?\)/);
    assert.match(sql, /position_in_store <= 2/);
    assert.doesNotMatch(sql, /password|owner|is_active/);
    assert.deepEqual(params, [[3, 2, 1]]);
    return [[
      { store_id: 1, tenant_id: 7, email: 'a@example.test', merchant_count: '3' },
      { store_id: 1, tenant_id: 7, email: 'b@example.test', merchant_count: '3' },
      { store_id: 2, tenant_id: 8, email: 'other@example.test', merchant_count: '1' },
      { store_id: 3, tenant_id: 7, email: 'c@example.test', merchant_count: '1' },
    ]];
  });
  const stores = [3, 2, 1].map((id) => ({ id, name: 'Example', slug: 'store-' + id, tenant_id: 7, currency: 'ILS' }));
  assert.deepEqual(await adminReads.withMerchants([]), []);
  assert.deepEqual(await adminReads.withMerchants(stores), [
    { ...stores[0], merchant_count: 1, merchants: ['c@example.test'] },
    { ...stores[1], merchant_count: 0, merchants: [] },
    { ...stores[2], merchant_count: 3, merchants: ['a@example.test', 'b@example.test'] },
  ]);
  assert.equal(query.mock.callCount(), 1);
});
