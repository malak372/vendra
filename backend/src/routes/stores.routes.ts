import { Router } from "express";
import { prisma } from "../lib/prisma";

export const storesRouter = Router();

storesRouter.get("/stores", async (req, res, next) => {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100 || (page - 1) * limit > 10000) {
      res.status(400).json({ error: "Invalid pagination parameters" });
      return;
    }
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (q.length > 120) { res.status(400).json({error:"Invalid q"}); return; }
    const where = q ? {OR:[{name:{contains:q}},{slug:{contains:q}}]} : undefined;
    const [stores, total] = await Promise.all([
      prisma.stores.findMany({
        where,
        select: { id: true, name: true, slug: true, currency: true, logo_url:true, _count: { select: { products: { where: { is_active: true } } } } },
        orderBy: { id: "asc" }, skip: (page - 1) * limit, take: limit,
      }),
      prisma.stores.count({ where }),
    ]);
    // product_count + total power the storefront "Stores" page
    res.json({ data: stores.map(({ _count, ...s }) => ({ ...s, product_count: _count.products })), total, page, limit });
  } catch (err) { next(err); }
});

storesRouter.get("/stores/:slug", async (req, res, next) => {
  try {
    const store = await prisma.stores.findUnique({
      where: { slug: String(req.params.slug) },
      select: { id: true, name: true, slug: true, currency: true, logo_url:true },
    });
    if (!store) { res.status(404).json({ error: "Store not found" }); return; }
    res.json({ data: store });
  } catch (err) { next(err); }
});
