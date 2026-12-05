import type { RowDataPacket } from 'mysql2';
import { authDb } from './auth-db';

/**
 * The optional catalogue additions (sql/04_catalog_wishlist_reviews.sql) may not be
 * installed on every database. Detect what exists once, so queries never reference
 * a missing column/table (which made /api/catalog/products, /api/stores etc. fail with 500).
 */
export interface SchemaInfo {
  productDescription: boolean;
  productOldPrice: boolean;
  productImage: boolean;
  storeLogo: boolean;
  reviews: boolean;
  wishlist: boolean;
  appUsers: boolean;
}

let cached: Promise<SchemaInfo> | undefined;
let loadedAt = 0;
// Re-check every minute, so adding a column/table (e.g. image_url) works without restarting the server.
const TTL_MS = 60_000;

async function load(): Promise<SchemaInfo> {
  const [rows] = await authDb().query<RowDataPacket[]>(
    `SELECT TABLE_NAME AS t, COLUMN_NAME AS c FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('products','stores','reviews','wishlist','app_users')`
  );
  const has = (t: string, c?: string) =>
    rows.some(r => String(r.t).toLowerCase() === t && (!c || String(r.c).toLowerCase() === c));
  return {
    productDescription: has('products', 'description'),
    productOldPrice: has('products', 'old_price'),
    productImage: has('products', 'image_url'),
    storeLogo: has('stores', 'logo_url'),
    reviews: has('reviews', 'rating'),
    wishlist: has('wishlist', 'product_id'),
    appUsers: has('app_users', 'email'),
  };
}

export function schemaInfo(): Promise<SchemaInfo> {
  if (cached && Date.now() - loadedAt > TTL_MS) cached = undefined;
  if (!cached) loadedAt = Date.now();
  cached ??= load().catch(err => {
    cached = undefined; // retry next time (e.g. DB was briefly unreachable)
    throw err;
  });
  return cached;
}

/** Column expression or NULL when the column does not exist. */
export const col = (exists: boolean, expr: string, alias: string) =>
  exists ? `${expr} AS ${alias}` : `NULL AS ${alias}`;
