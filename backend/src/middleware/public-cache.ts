import type { RequestHandler } from 'express';
import { redis } from '../lib/redis';

// Short Redis cache for anonymous catalogue reads (store list, store pages, search, categories).
// The database sits behind a high-latency link, so repeated page views are served from Redis.
// These answers are the same for every visitor, so only the URL is used as the key; only GET 200 answers are stored.
const TTL_SECONDS = 30;
const CACHEABLE = [
  /^\/stores$/,
  /^\/stores\/featured$/,
  /^\/stores\/[^/]+\/products$/,
  /^\/catalog\/products$/,
  /^\/catalog\/products\/\d+$/,
  /^\/catalog\/categories$/,
  /^\/catalog\/price-range$/,
  /^\/stats$/
];
const KEEP_HEADERS = ['x-search-engine'];

export const publicCache: RequestHandler = async (req, res, next) => {
  if (req.method !== 'GET' || !CACHEABLE.some((r) => r.test(req.path))) return next();
  const key = `vendra:public:${req.originalUrl}`;
  let client: Awaited<ReturnType<typeof redis>>;
  try {
    client = await redis();
    const hit = await client.get(key);
    if (hit) {
      const { body, headers } = JSON.parse(hit) as { body: string; headers: Record<string, string> };
      for (const [h, v] of Object.entries(headers)) res.setHeader(h, v);
      res.setHeader('x-cache', 'HIT');
      res.type('application/json').send(body);
      return;
    }
  } catch {
    return next(); // Redis down: answer from the database as before
  }
  const original = res.json.bind(res);
  res.json = (data: unknown) => {
    if (res.statusCode === 200) {
      const headers: Record<string, string> = {};
      for (const h of KEEP_HEADERS) { const v = res.getHeader(h); if (v !== undefined) headers[h] = String(v); }
      client.set(key, JSON.stringify({ body: JSON.stringify(data), headers }), { EX: TTL_SECONDS }).catch(() => {});
    }
    res.setHeader('x-cache', 'MISS');
    return original(data);
  };
  next();
};
