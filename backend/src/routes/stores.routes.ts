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
    const stores = await prisma.stores.findMany({
      where: q ? {OR:[{name:{contains:q}},{slug:{contains:q}}]} : undefined,
      select: { id: true, name: true, slug: true, currency: true, logo_url:true },
      orderBy: { id: "asc" }, skip: (page - 1) * limit, take: limit,
    });
    res.json({ data: stores, page, limit });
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
