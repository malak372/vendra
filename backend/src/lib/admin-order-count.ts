import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { databaseName } from './auth-config';
import { log } from './logger';

type Snapshot = { orders: number; orders_as_of: string };
export type SnapshotStore = {
  load(): Promise<unknown>;
  save(snapshot: Snapshot): Promise<void>;
};

const refreshAge = 15 * 60_000;
const maxAge = 60 * 60_000;
const failureDelay = 5 * 60_000;

export function snapshotFile(connection: string) {
  const url = new URL(connection);
  const key = createHash('sha256').update(JSON.stringify([
    url.hostname, url.port || '3306', databaseName(connection),
  ])).digest('hex');
  return new URL(`../../logs/admin-orders-v1-${key}.json`, import.meta.url);
}

// The local, ignored snapshot contains only the count and its timestamp.
// A failed disk read/write must never prevent a live count or expose DB details.
export const localSnapshot: SnapshotStore = {
  async load() {
    try {
      return JSON.parse(await readFile(snapshotFile(process.env.DATABASE_URL!), 'utf8'));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') log('warn', 'admin_count_cache_read_failed');
      return null;
    }
  },
  async save(snapshot) {
    const file = snapshotFile(process.env.DATABASE_URL!);
    const temp = new URL(`${file.href}.${randomUUID()}.tmp`);
    await mkdir(new URL('.', file), { recursive: true });
    await writeFile(temp, JSON.stringify(snapshot), { mode: 0o600, flag: 'wx' });
    try {
      await rename(temp, file);
    } catch (error) {
      await unlink(temp).catch(() => {});
      throw error;
    }
  },
};

export function count(value: unknown) {
  if (typeof value === 'string' && /^\d+$/.test(value)) value = Number(value);
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export function createOrderCount(fetchCount: () => Promise<unknown>, now: () => number, store?: SnapshotStore) {
  let snapshot: Snapshot | undefined;
  let initialized: Promise<void> | undefined;
  let pending: Promise<void> | undefined;
  let retryAfter = 0;

  async function restore() {
    if (!store) return;
    try {
      const saved = await store.load() as Partial<Snapshot> | null;
      const stamp = saved?.orders_as_of;
      const orders = count(saved?.orders);
      if (orders !== null && typeof stamp === 'string' && Number.isFinite(Date.parse(stamp))
          && new Date(stamp).toISOString() === stamp && Date.parse(stamp) <= now()) {
        snapshot = { orders, orders_as_of: stamp };
      }
    } catch {
      log('warn', 'admin_count_cache_invalid');
    }
  }

  function age() {
    return snapshot ? now() - Date.parse(snapshot.orders_as_of) : Infinity;
  }

  async function refresh(startup: boolean) {
    const started = now();
    try {
      const orders = count(await fetchCount());
      if (orders === null) throw new Error('Invalid count');
      snapshot = { orders, orders_as_of: new Date(started).toISOString() };
      retryAfter = 0;
    } catch (error) {
      // The local tunnel may open after the API starts. A refused connection
      // never ran COUNT, so allow the first authenticated read to try again.
      const refused = startup && (error as NodeJS.ErrnoException | null)?.code === 'ECONNREFUSED';
      retryAfter = refused ? 0 : now() + failureDelay;
      log('warn', 'admin_order_count_failed', { durationMs: now() - started });
      return;
    }
    log('info', 'admin_order_count_refreshed', { durationMs: now() - started });
    try {
      await store?.save(snapshot);
    } catch {
      log('warn', 'admin_count_cache_write_failed');
    }
  }

  function current() {
    const valid = age() >= 0 && age() < maxAge ? snapshot : undefined;
    return {
      orders: valid?.orders ?? null,
      orders_as_of: valid?.orders_as_of ?? null,
      orders_refreshing: Boolean(pending && age() >= refreshAge),
      orders_retry_at: retryAfter > now() ? new Date(retryAfter).toISOString() : null,
    };
  }

  async function read(source: 'request' | 'startup' = 'request') {
    await (initialized ??= restore());
    if (age() < 0 || age() >= maxAge) snapshot = undefined;
    if (!pending && age() >= refreshAge && now() >= retryAfter) {
      // Startup and dashboard requests share one scan. No periodic timer.
      pending = refresh(source === 'startup').finally(() => { pending = undefined; });
    }
    return current();
  }
  return { read, current };
}
