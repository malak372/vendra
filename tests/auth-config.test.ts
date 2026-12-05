import test from 'node:test';
import assert from 'node:assert/strict';
import { authWritesAllowed, databaseName } from '../src/lib/auth-config';
const base = 'mysql://malak:fake%40password@127.0.0.1:3307/shopdb';
test('reads database from DATABASE_URL', () => assert.equal(databaseName(base), 'shopdb'));
test('rejects invalid database URL', () => assert.throws(() => databaseName('postgres://x:y@localhost/shopdb')));
test('auth writes are disabled by default', () => assert.equal(authWritesAllowed({ DATABASE_URL: base }), false));
test('auth writes require exact matching confirmation', () => assert.equal(authWritesAllowed({ DATABASE_URL: base, ENABLE_AUTH_WRITES: 'true', AUTH_CONFIRM_DB: 'shopdb_dev' }), false));
test('auth writes are enabled only after explicit confirmation', () => assert.equal(authWritesAllowed({ DATABASE_URL: base, ENABLE_AUTH_WRITES: 'true', AUTH_CONFIRM_DB: 'shopdb' }), true));
