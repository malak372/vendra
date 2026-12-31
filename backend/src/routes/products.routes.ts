import { Router } from "express";
import { prisma } from "../lib/prisma";

export const productsRouter = Router();

// Public catalog: select the store first, then filter EVERY product by store_id.
productsRouter.get("/stores/:slug/products", async (req, res, next) => {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100 || (page - 1) * limit > 10000) {
      res.status(400).json({ error: "Invalid pagination parameters" });
      return;
    }
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const category = typeof req.query.category === "string" ? req.query.category.trim() : "";
    if (search.length > 100 || category.length > 60) {
      res.status(400).json({ error: "Search or category is too long" }); return;
    }
    const store = await prisma.stores.findUnique({
      where: { slug: String(req.params.slug) }, select: { id: true, name: true, slug: true, currency: true },
    });
    if (!store) { res.status(404).json({ error: "Store not found" }); return; }
    const products = await prisma.products.findMany({
      where: {
        store_id: store.id,
        is_active: true,
        ...(category ? { category } : {}),
        ...(search ? { title: { contains: search } } : {}),
      },
      select: { id: true, sku: true, title: true, category: true, price: true, old_price: true, stock_qty: true, image_url: true },
      orderBy: { id: "asc" }, skip: (page - 1) * limit, take: limit,
    });
    // BigInt is not JSON-serializable in JavaScript; convert IDs to strings.
    res.json({ store, data: products.map((p) => ({ ...p, id: p.id.toString(), price: p.price.toString(), old_price: p.old_price?.toString() ?? null })), page, limit });
  } catch (err) { next(err); }
});
