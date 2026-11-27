# Vendra — frontend API extension (2026-11-27)

This is the user's uploaded backend, extended without deleting existing Auth, Cart, Checkout, Merchant, Admin, Event or Search modules.

## Requirements covered

| Feature | Endpoint / location | Notes |
| --- | --- | --- |
| Homepage counts | `GET /api/stats` | Live store / active product / customer counts |
| Search, category, store, price, rating, sorting and pagination | `GET /api/catalog/products` | `q`, `category`, `store` (slug), `max_price`, `min_rating`, `sort=newest\|price_asc\|price_desc\|rating`, `page`, `limit` |
| Categories | `GET /api/catalog/categories` | Distinct categories with active product counts |
| Best-selling products | `GET /api/catalog/trending?limit=8` | Sums quantities from `order_items`; may be expensive on a huge dataset |
| Four featured stores | `GET /api/stores/featured?limit=4` | Deterministic by store ID; earliest active product is featured, not a merchandising/AI recommendation |
| Product reviews | `GET /api/products/:id/reviews` | Rating, comment, count, average, anonymous author label, paging |
| Create/update one review | `POST /api/products/:id/reviews` | Customer session required, app-writes approval required |
| Wishlist | `GET/POST /api/wishlist`, `DELETE /api/wishlist/:productId` | Bearer token for shopper/customer role, app-writes approval for mutations |
| Browse stores | `GET /api/stores` | Adds optional `q` filtering; existing pagination preserved |
| Existing cart | `POST /api/cart/items` | Now accepts both `product_id` and `productId`, plus `quantity`; x-cart-id guest session or customer login |
| Shopper vs store owner | Existing `/api/auth/login` + `/api/auth/me` | `customer` is Shopper, `merchant` is Store Owner. Admin role remains separately supported. |
| Optional catalog fields | `products.description`, `products.old_price`, `products.image_url`, `stores.logo_url` | Nullable until data is supplied |
| New app-owned tables | `reviews`, `wishlist` | Requires team-approved manual SQL migration |

## Important deployment steps (do not skip)

1. Backup and obtain team/DBA approval to alter the shared `shopdb`. The schema additions are in `sql/04_catalog_wishlist_reviews.sql`, run only once after `sql/01_auth_shopdb.sql` has created `app_users`.
2. Do not run `prisma db push` or automatic migrations against the original course data. Run the approved SQL script after reviewing it.
3. Set a local `backend/.env` based on `.env.example`; the ZIP does **not** include `.env`, passwords, generated code or `node_modules`.
4. Inside `backend/`, run `npm install`, `npm run db:generate`, `npm run typecheck`, `npm test` then `npm run dev`.
5. Validate `GET /api/db-health`, `GET /api/stats`, `GET /api/catalog/categories`, `GET /api/catalog/products?sort=price_asc&page=1&limit=24`, `GET /api/catalog/trending?limit=8`, `GET /api/stores/featured?limit=4` and `GET /api/products/1/reviews`.
6. Reviews / Wishlist writes require user sign-in with a **customer** account and `ENABLE_AUTH_WRITES=true`, `AUTH_CONFIRM_DB=shopdb` (only with approval). Existing `merchant` features are intentionally guarded by `requireDevWrites` and **cannot write to the original shopdb**. If using a dev DB change the confirmation name accordingly.
7. Elasticsearch and Redis are already optional/required by existing modules: Redis is required for sessions and cart; Elasticsearch is still used by the existing reindex workflow, but this new enriched catalog query uses MySQL for consistent filters, review aggregates, sorting and counts.

## Example requests

```http
GET /api/catalog/products?q=watch&category=Garden&max_price=100&min_rating=4.5&sort=rating&page=1&limit=24
GET /api/catalog/products?store=doyle-ltd-shop-2&sort=newest
GET /api/catalog/categories
GET /api/catalog/trending?limit=8
GET /api/stores/featured?limit=4
GET /api/stats
GET /api/products/1/reviews
Authorization: Bearer <token>
GET /api/wishlist
POST /api/wishlist
Content-Type: application/json
{"product_id":"1"}
DELETE /api/wishlist/1
```

## Data and security notes

- Existing authentication, role checks and merchant store/tenant scoping remain intact.
- Review and wishlist owner identity is derived from the authenticated session, **not** supplied by the client.
- Public review author labels are anonymized. Actual person names are not part of `app_users` in the uploaded schema.
- Only active products appear in the public catalogue.
- The supplied ZIP includes neither uploaded real database credentials nor an actual database export.
- We could not regenerate the Prisma Client or complete integration tests in the execution environment because Prisma's required Linux engine binary download was unavailable. A `tsc` run against the *old* generated client reports missing new fields/models until `npm run db:generate` succeeds on your computer. The existing unit tests could not run in this environment due to a Windows-only `esbuild` binary in the uploaded dependencies. This is not a claim that the new endpoints were fully tested.
