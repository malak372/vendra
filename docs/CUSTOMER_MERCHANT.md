# Customer & Merchant — Aya

Store owner (merchant) dashboard, the customer journey, tenant isolation and the
evidence script for the report.

## Merchant dashboard (frontend `/merchant`)

Sign in as a **Store Owner** → you land on `/merchant`.

| Page | Path | What it does |
|---|---|---|
| Overview | `/merchant` | Revenue, orders, average order, products · 30‑day daily revenue chart · orders by status · best sellers · stock alerts with one‑click restock (+10) · latest orders |
| Products | `/merchant/products` | Search (name / SKU), filter by stock / category / visibility, sort · add & edit products (price, sale price, stock, image, description) · show / hide a product |
| Inventory | `/merchant/inventory` | Stock levels first: −1 / +1 / +10 buttons or type an exact quantity |
| Orders | `/merchant/orders` | Status tabs, search by order number · order details with items · move an order to its next status (paid → fulfilled → shipped → delivered, or cancel / refund) |
| Store profile | `/merchant/store` | Store name and logo |

A merchant who owns several stores chooses one (sent as the `x-store-id` header).

## Backend endpoints (`backend/src/routes/merchant.routes.ts`)

All merchant routes require a merchant session and are scoped by the
`merchantScope` middleware to ONE `store_id` **and** `tenant_id` from
`merchant_assignments`. Every SQL statement filters by both columns, so another
tenant's rows are never read or changed (they return `404`, a foreign store id
returns `403`).

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/api/merchant/stores` | Stores assigned to the signed‑in merchant |
| GET | `/api/merchant/me` | Current store |
| GET | `/api/merchant/dashboard` | KPIs, daily sales (last 30 days with activity), status breakdown, top products, inventory summary, low stock, recent orders. Redis‑cached 60 s (`?fresh=1` bypasses), cache cleared on every product/stock/order change |
| GET | `/api/merchant/products` | `q, category, stock=all|in|low|out, status=all|active|inactive, sort, page, limit` → `data, total, categories` |
| GET | `/api/merchant/products/:id` | One product of this store |
| POST | `/api/merchant/products` | Create (duplicate SKU in the store → `409`) |
| PATCH | `/api/merchant/products/:id` | Edit fields / visibility |
| POST | `/api/merchant/products/:id/stock` | `{delta}` or `{set}` — one atomic `UPDATE`, never below 0 |
| GET | `/api/merchant/orders` | `status, q (order number prefix), page, limit` → `data, total` |
| GET | `/api/merchant/orders/:id` | Items with product titles, customer, `next_statuses` |
| PATCH | `/api/merchant/orders/:id/status` | Legal transitions only (optimistic check against concurrent changes) |
| PATCH | `/api/merchant/store` | Name / logo |

Indexes used on `shopdb_full`: `idx_orders_store_status_created`,
`idx_orders_store_created`, `fk_items_order`, `uq_products_store_sku`.

Also added for the storefront: `GET /api/catalog/price-range` and
`product_count` + `total` on `GET /api/stores`.

## Evidence for the report

With the SSH tunnel and the backend running (`npm run dev`) on `shopdb_full`:

```bash
cd backend
MERCHANT_A_EMAIL=... MERCHANT_A_PASSWORD=... \
MERCHANT_B_EMAIL=... MERCHANT_B_PASSWORD=... \
npm run evidence:customer-merchant
```

(PowerShell: `$env:MERCHANT_A_EMAIL="..."` etc. on separate lines, then `npm run evidence:customer-merchant`.)

Merchant B must own a store of a **different tenant**. Without `CUSTOMER_EMAIL`
the script registers a fresh test customer; `SKIP_CHECKOUT=1` skips placing a
real order.

It writes `docs/database-evidence/customer-merchant/`:

- `report.md` — journey steps, timing table, isolation table (paste into the report)
- `performance.csv` — median / cold / p95 per request vs. target
  (store pages & purchase < 1 s, search & merchant dashboard < 2 s)
- `tenant-isolation.csv` — merchant B / customer / no login against merchant A's data
- `results.json` — everything above
