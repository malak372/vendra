import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import express, { Router, type ErrorRequestHandler, type RequestHandler } from 'express';
import bcrypt from 'bcryptjs';
import type { PoolConnection } from 'mysql2/promise';
import { createAdminAccountActions } from '../src/lib/admin-accounts';
import { HttpError } from '../src/lib/http';
import { requireIdentity, requireRole, sessionIdentity } from '../src/lib/sessions';
import { authWritesAllowed } from '../src/lib/auth-config';
import { authWriteGate } from '../src/middleware/auth-writes';
import { registerAdminAccountActions } from '../src/routes/admin-account.routes';

const largeId = '18446744073709551615';

function accountFixture(role = 'merchant', active = 1, store: number | null = 17, duplicate = false) {
  const calls: Array<{ sql: string; params: unknown[] }> = [];
  const connection = {
    async execute(sql: string, params: unknown[]) {
      calls.push({ sql, params });
      if (sql.startsWith('SELECT role')) return [[{ role, is_active: active }]];
      if (sql.startsWith('SELECT tenant_id')) return [store === null ? [] : [{ tenant_id: store }]];
      if (duplicate && sql.startsWith('INSERT')) throw Object.assign(new Error('duplicate'), { code: 'ER_DUP_ENTRY' });
      return [{ affectedRows: 1 }];
    },
  } as unknown as PoolConnection;
  const transaction = <T>(work: (conn: PoolConnection) => Promise<T>) => work(connection);
  return { calls, transaction };
}

test('self changes and other administrator changes cannot update accounts or revoke sessions', async () => {
  const { calls, transaction } = accountFixture('admin');
  const actions = createAdminAccountActions(transaction, () => assert.fail('Unexpected rotation'));
  await assert.rejects(actions.setActive('1', '1', false), { status: 403 });
  assert.equal(calls.length, 0);
  await assert.rejects(actions.setActive('1', largeId, false), { status: 403 });
  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /FOR UPDATE/);
  assert.deepEqual(calls[0].params, [largeId]);
});

test('status transitions rotate before updating, unchanged status leaves sessions alone', async () => {
  for (const active of [true, false]) {
    const { calls, transaction } = accountFixture('merchant', Number(!active));
    const actions = createAdminAccountActions(transaction, async (id) => {
      assert.equal(id, largeId);
      assert.equal(calls.length, 1);
      assert.match(calls[0].sql, /FOR UPDATE/);
    });
    assert.equal(await actions.setActive('1', largeId, active), true);
    assert.deepEqual(calls[1].params, [Number(active), largeId]);
  }
  const { calls, transaction } = accountFixture();
  const unchanged = createAdminAccountActions(transaction, () => assert.fail('Unexpected rotation'));
  assert.equal(await unchanged.setActive('1', largeId, true), false);
  assert.equal(calls.length, 1);
  const failed = createAdminAccountActions(transaction, async () => { throw new HttpError(503, 'Unavailable'); });
  await assert.rejects(failed.setActive('1', largeId, false), { status: 503 });
  assert.ok(calls.every(({ sql }) => sql.startsWith('SELECT')));
});

test('a legacy token or a token from before activation cannot be reused', () => {
  const identity = { id: largeId, role: 'merchant' as const, email: 'merchant@example.test' };
  assert.equal(sessionIdentity({}, 'current'), null);
  assert.equal(sessionIdentity({ identity, generation: 'before-disable' }, 'after-reactivation'), null);
  assert.equal(sessionIdentity({ identity, generation: 'while-disabling' }, 'after-reactivation'), null);
  assert.equal(sessionIdentity({ identity, generation: 'after-reactivation' }, null), null);
  assert.deepEqual(sessionIdentity({ identity, generation: 'after-reactivation' }, 'after-reactivation'), identity);
});

test('assignment derives tenant from the locked store and preserves the exact account ID', async () => {
  const { calls, transaction } = accountFixture('merchant', 1, 17);
  const actions = createAdminAccountActions(transaction);
  assert.equal(await actions.assign(largeId, 4_294_967_295), 17);
  assert.match(calls[0].sql, /FOR UPDATE/);
  assert.match(calls[1].sql, /LOCK IN SHARE MODE/);
  assert.deepEqual(calls[2].params, [largeId, 4_294_967_295, 17]);
  assert.doesNotMatch(calls[2].sql, /ON DUPLICATE/);
});

test('assignment conflicts and missing stores are rejected, inactive merchants can have assignments removed', async () => {
  const inactive = accountFixture('merchant', 0);
  await assert.rejects(createAdminAccountActions(inactive.transaction).assign(largeId, 1), { status: 409 });
  assert.equal(inactive.calls.length, 1);
  await createAdminAccountActions(inactive.transaction).removeAssignment(largeId, 1);
  assert.deepEqual(inactive.calls.at(-1)?.params, [largeId, 1]);
  const missing = accountFixture('merchant', 1, null);
  await assert.rejects(createAdminAccountActions(missing.transaction).assign(largeId, 1), { status: 404 });
  assert.equal(missing.calls.length, 2);
  const duplicate = accountFixture('merchant', 1, 17, true);
  await assert.rejects(createAdminAccountActions(duplicate.transaction).assign(largeId, 1), { status: 409 });
});

test('account creation hashes passwords and reports a duplicate email as a conflict', async () => {
  const password = 'temporary-pass';
  const { transaction } = accountFixture();
  const create = createAdminAccountActions(transaction, undefined, async (email, hash, role) => {
    assert.equal(email, 'example@example.test');
    assert.equal(role, 'customer');
    assert.notEqual(hash, password);
    assert.equal(await bcrypt.compare(password, hash), true);
    throw Object.assign(new Error('duplicate'), { code: 'ER_DUP_ENTRY' });
  });
  await assert.rejects(create.create('example@example.test', password, 'customer'), { status: 409 });
});

test('account routes are registered after the production admin guard with the real write gate', () => {
  const router = readFileSync(new URL('../src/routes/admin.routes.ts', import.meta.url), 'utf8');
  assert.ok(router.indexOf("adminRouter.use('/admin', requireIdentity, requireRole('admin'))") >= 0);
  assert.ok(router.indexOf('registerAdminAccountActions(adminRouter, createAdminAccountActions(), requireAuthWrites, log)') >
    router.indexOf("adminRouter.use('/admin', requireIdentity, requireRole('admin'))"));
});

test('HTTP mutations apply authorization, write protection, validation and audit metadata', async () => {
  const calls: unknown[][] = [];
  const events: Record<string, unknown>[] = [];
  const actions: ReturnType<typeof createAdminAccountActions> = {
    async create(...args) { calls.push(args); return largeId; },
    async setActive(...args) { calls.push(args); return true; },
    async assign(...args) { calls.push(args); return 17; },
    async removeAssignment(...args) { calls.push(args); },
  };
  const blockedGate = authWriteGate(() => authWritesAllowed({}));
  const testGate: RequestHandler = (req, res, next) => {
    if (req.get('x-test-gate') === 'blocked') return blockedGate(req, res, next);
    next();
  };
  const router = Router();
  router.use('/admin', (req, res, next) => {
    const role = req.get('x-test-role');
    if (!role) return requireIdentity(req, res, next);
    res.locals.identity = { id: '1', role };
    next();
  }, requireRole('admin'));
  registerAdminAccountActions(router, actions, testGate, (_level, _event, data = {}) => events.push(data));
  const app = express();
  app.use(express.json());
  app.use('/api', router);
  const errors: ErrorRequestHandler = (error, _req, res, _next) => {
    res.status(error instanceof HttpError ? error.status : 500).json({ error: error.message });
  };
  app.use(errors);
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const send = (method: string, path: string, body: unknown, role = 'admin', gate = 'allowed') => fetch(
      `http://127.0.0.1:${address.port}/api/admin${path}`,
      { method, headers: { 'Content-Type': 'application/json', 'x-test-role': role, 'x-test-gate': gate }, body: JSON.stringify(body) },
    );
    const request = { email: 'Example@example.test', role: 'merchant', password: 'temporary-pass' };
    assert.equal((await send('POST', '/users', request, '')).status, 401);
    assert.equal((await send('POST', '/users', request, 'merchant')).status, 403);
    assert.equal((await send('POST', '/users', request, 'admin', 'blocked')).status, 503);
    assert.equal((await send('POST', '/users', { ...request, role: 'admin' })).status, 400);
    assert.equal((await send('POST', '/users', { ...request, password: 'é'.repeat(37) })).status, 400);
    assert.equal((await send('PATCH', `/users/${largeId}`, { isActive: 'false' })).status, 400);
    assert.equal((await send('POST', '/merchant-assignments', { userId: Number(largeId), storeId: 1 })).status, 400);
    assert.equal(calls.length, 0);
    const created = await send('POST', '/users', request);
    assert.equal(created.status, 201);
    assert.deepEqual(await created.json(), { id: largeId, email: 'example@example.test', role: 'merchant' });
    const updated = await send('PATCH', `/users/${largeId}`, { isActive: false });
    assert.equal(updated.status, 200);
    const assigned = await send('POST', '/merchant-assignments', { userId: largeId, storeId: '4294967295', tenantId: 123 });
    assert.equal(assigned.status, 201);
    assert.deepEqual(await assigned.json(), { ok: true, userId: largeId, storeId: 4_294_967_295, tenantId: 17 });
    assert.equal((await send('DELETE', `/merchant-assignments/${largeId}/4294967295`, undefined)).status, 200);
    assert.deepEqual(calls.slice(1), [['1', largeId, false], [largeId, 4_294_967_295], [largeId, 4_294_967_295]]);
    assert.equal(events.length, 4);
    assert.doesNotMatch(JSON.stringify(events), /temporary-pass|example@example.test/);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
