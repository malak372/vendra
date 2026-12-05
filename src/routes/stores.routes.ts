import { Router } from "express";
import type { RowDataPacket } from "mysql2";
import { authDb } from "../lib/auth-db";
import { col, schemaInfo } from "../lib/schema-info";
import { HttpError, json, pageArgs } from "../lib/http";

export const storesRouter = Router();

// Store row + live counts. logo_url is NULL when the optional column is not installed.
const storeColumns = (logo: boolean) => `s.id, s.name, s.slug, s.currency, ${col(logo, "s.logo_url", "logo_url")},
  (SELECT COUNT(*) FROM products p WHERE p.store_id = s.id AND p.is_active = 1) AS product_count,
  (SELECT p.category FROM products p WHERE p.store_id = s.id AND p.is_active = 1
     GROUP BY p.category ORDER BY COUNT(*) DESC, p.category LIMIT 1) AS top_category`;

const out = (r: RowDataPacket) => ({
  id: Number(r.id), name: r.name, slug: r.slug, currency: r.currency, logo_url: r.logo_url ?? null,
  product_count: Number(r.product_count || 0), top_category: r.top_category ?? null,
});

// GET /api/stores?q=&page=&limit=
storesRouter.get("/stores", async (req, res) => {
  const s = await schemaInfo();
  const { page, limit, skip } = pageArgs(req);
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (q.length > 120) throw new HttpError(400, "Invalid q");
  const where = q ? "WHERE s.name LIKE ? OR s.slug LIKE ?" : "";
  const params: (string | number)[] = q ? [`%${q}%`, `%${q}%`] : [];
  const db = authDb();
  const [countRows] = await db.query<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM stores s ${where}`, params);
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT ${storeColumns(s.storeLogo)} FROM stores s ${where} ORDER BY s.id LIMIT ? OFFSET ?`,
    [...params, limit, skip]
  );
  json(res, { data: rows.map(out), total: Number(countRows[0].total), page, limit });
});

// GET /api/stores/:slug
storesRouter.get("/stores/:slug", async (req, res, next) => {
  if (req.params.slug === "featured") return next();
  const s = await schemaInfo();
  const [rows] = await authDb().query<RowDataPacket[]>(
    `SELECT ${storeColumns(s.storeLogo)} FROM stores s WHERE s.slug = ? LIMIT 1`, [String(req.params.slug)]
  );
  if (!rows.length) throw new HttpError(404, "Store not found");
  json(res, { data: out(rows[0]) });
});
