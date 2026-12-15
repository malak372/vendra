# Vendra database indexing and query performance

**Status — prepared for an isolated MySQL clone. All live measurements are NOT RUN.**

## Repository scope

The eight coursework tables and the Prisma models for reviews and wishlists are described in [schema.prisma](../../prisma/schema.prisma). The three auth-side tables and their keys come from [01_auth_shopdb.sql](../01_auth_shopdb.sql). Teammates already added the review and wishlist indexes in [04_catalog_wishlist_reviews.sql](../04_catalog_wishlist_reviews.sql) and a small index inspection in [00_read_only_checks.sql](../00_read_only_checks.sql). The old auth-dev script is deprecated. The shared-database scripts that select `shopdb` are outside this experiment.

This inventory describes repository declarations. The imported clone can contain additional indexes, different names, data types, or constraint definitions. Capture live metadata with [00_inventory.sql](00_inventory.sql) before selecting an experiment. For affected tables, retain sanitized `SHOW CREATE TABLE` output alongside the index inventory.

## Existing indexes

| Table | Primary key | Secondary indexes in repository order and purpose |
| --- | --- | --- |
| `tenants` | `(id)` | No secondary index declared. |
| `stores` | `(id)` | Unique `uq_stores_slug (slug)` for public store lookup. `fk_stores_tenant (tenant_id)` supports tenant-to-store traversal and the FK. |
| `customers` | `(id)` | Unique `uq_customers_store_email (store_id,email)` enforces store-scoped email uniqueness and supports the store relationship. |
| `orders` | `(id)` | `fk_orders_customer (customer_id)` and `fk_orders_store (store_id)` support relationships and their respective lookups. |
| `order_items` | `(id)` | `fk_items_order (order_id)` retrieves order lines. `fk_items_product (product_id)` supports product joins and quantity aggregation. |
| `payments` | `(id)` | `fk_payments_order (order_id)` supports per-order payment lookup and the FK. |
| `products` | `(id)` | Unique `uq_products_store_sku (store_id,sku)` supports exact store/SKU lookups, per-store SKU prefixes, store traversal, and the store FK. |
| `events` | `(id)` | No secondary index declared. The admin feed orders by ID descending. |
| `app_users` | `(id)` | Unique `uq_app_users_email (email)` supports login, email prefixes, and duplicate prevention. `idx_app_users_role_active (role,is_active)` starts with role and also supports role-plus-active filtering. |
| `merchant_assignments` | `(user_id,store_id)` | `idx_merchant_assignments_store (store_id,tenant_id)` supports reverse lookup by store. The PK supports per-user reads and assignment uniqueness. The account FK is on `user_id`. Store and tenant are logical references. |
| `app_order_ownership` | `(user_id,source_db,order_id)` | Unique `uq_app_order_source (source_db,order_id)` enforces one owner per source order. `idx_app_order_owner_time (user_id,created_at)` supports per-user time ordering. The PK starts with the account FK column. |
| `reviews` | `(id)` | Unique `uq_review_product_user (product_id,user_id)` enforces one review per product/user. `idx_reviews_product_created (product_id,created_at)` adds date ordering within a product. The SQL declares an FK on `user_id`, which may have an engine-created supporting index to confirm in the clone. |
| `wishlist` | `(user_id,product_id)` | `idx_wishlist_product (product_id)` supports reverse lookups. The PK starts with the account FK column. |

## Workload and proposed experiments

| Pattern and source | Concern and experiment |
| --- | --- |
| **D01–D04** in [admin.routes.ts](../../src/routes/admin.routes.ts) | Dashboard issues four independent exact counts in parallel. Compare which eligible index each count scans. A new filterless covering index is usually a poor first choice. Measure SQL counts individually and dashboard wall time separately. |
| **M01–M03** in [admin-reads.ts](../../src/lib/admin-reads.ts) | Role-only merchant paging sorts by ID. **`merchant_role`** tests `app_users(role,id)`, since `is_active` sits between role and the implicit PK in the existing role index. The unique email index may be the better starting point for a selective email prefix. The assignment PK already supports a merchant range in store-ID order. The store join checks both store ID and tenant. |
| **O01–O05** in [admin-reads.ts](../../src/lib/admin-reads.ts) | Global list and detail are PK controls. For store, status and date together, **`orders_status_date`** tests `orders(store_id,status,created_at)`. For store/date with any status, **`orders_date`** tests `orders(store_id,created_at)` separately. A date range before ID can still require a sort for the current `ORDER BY id DESC`. Selective date ranges and broad date ranges may favor different plans. Order-line paging starts from the existing order ID index and checks the tenant from the parent order. |
| **P01–P03** in [admin-reads.ts](../../src/lib/admin-reads.ts) | **`products_browse`** tests `products(store_id,category,is_active,id)` for equality on all three filters followed by ID paging. **`products_title`** tests `products(store_id,is_active,title)` for the title side of the literal prefix search. The existing unique store/SKU index is already a candidate for the SKU side. An OR over title and SKU may use an index merge, a single index with residual filtering, or a scan. Record the actual choice for both title-selective and SKU-selective values. |
| **A01** in [admin.routes.ts](../../src/routes/admin.routes.ts) | The global marketplace feed reads by ID descending. Benchmark early and deep pages against the PK. An index on occurrence time would not support the current sort. A tenant/store/events index is deferred until a matching filtered endpoint exists. |
| **T01–T03** in [merchant middleware](../../src/middleware/merchant.ts) and [merchant routes](../../src/routes/merchant.routes.ts) | The account-to-store mapping and store PK already support ownership checks. **`orders_tenant`** tests `orders(tenant_id,store_id,id)` for authorized per-tenant/store order lists and ID sorting. A globally unique store ID may make the tenant prefix redundant for this workload, so compare the existing store index first. The product query is a control with the existing store/SKU index and no new tenant-first product index. |

The admin product query uses anchored literal prefixes with explicit wildcard escaping. The public catalog uses leading-wildcard substring search, review aggregation and a separate count, so the title candidate is not a proposal for that workload. Index order does not enforce authorization. Retain tenant checks even where a store ID is globally unique. [Public catalog query](../../src/routes/catalog.routes.ts) · [Admin list filters](../../src/routes/admin-read.routes.ts)

### Selectivity, coverage and cost

- A B-tree supports leftmost prefixes. A predicate on `created_at` can narrow an index interval after equality on the preceding key parts. Skipping `status` prevents the store/status/date key from providing the same contiguous store/date range. Skipping `category` similarly weakens the browse index's usefulness for store plus active status. Test broad and selective parameter sets before choosing either alternative. [MySQL index usage](https://dev.mysql.com/doc/refman/8.0/en/mysql-indexes.html)
- InnoDB secondary indexes carry the PK. Check an existing index's effective ordering before adding an explicit ID suffix. A keys-only merchant list could be covered by `(role,id)`, but the current list also reads email, status and creation time. The existing assignment PK contains the mapping keys and the clustered row contains the tenant. Joined store names still require a store lookup. List queries intentionally project business columns, so the candidates are primarily filtering and ordering indexes. [InnoDB index extensions](https://dev.mysql.com/doc/refman/8.0/en/index-extensions.html)
- `is_active` by itself is low-cardinality. The useful question is how selective status and category are *within each store*. A full title key stores more bytes than a numeric key. Browse and title candidates add maintenance on product inserts and on updates to their indexed fields. Order candidates add writes during checkout, and the status-prefixed key adds maintenance during status transitions. Compare clone `INDEX_LENGTH` and, where available, per-index page counts. Invisible indexes are maintained and consume storage even when excluded from plans. [MySQL invisible indexes](https://dev.mysql.com/doc/refman/8.0/en/invisible-indexes.html)
- Review `idx_merchant_assignments_store` for observed reverse lookups and `idx_app_order_owner_time` for per-user chronological reads. Their usefulness cannot be decided from this admin workload alone. The two review keys share `product_id` but serve different uniqueness and ordering purposes. A store-leading candidate overlaps `fk_orders_store` and an existing store-leading product index. Keep all existing keys in these experiments. Compare live key prefixes, direction, uniqueness, FK requirements and usage over a representative Performance Schema interval before considering any separate removal. Zero recorded lookups after a restart or on a quiet clone is insufficient evidence. [MySQL sys schema views](https://dev.mysql.com/doc/refman/8.0/en/sys-schema.html)

## Reproduce on an isolated clone

Use MySQL 8.0.21 or newer in the 8.0 series, or MySQL 8.4. Confirm the clone has the current auth and catalog schema, and use an account scoped to that clone. Start the `mysql` client from `backend/sql/indexing` so the relative `SOURCE` commands resolve. Give the clone a name ending in `_phase3a_dev`, select it when connecting, and set `@phase3_confirm_schema` to its exact name. Use a read-only account for preflight and workloads where possible, and a clone-only DDL account for candidate creation and rollback. Confirm the available disk and lock window before creating indexes. [MySQL EXPLAIN](https://dev.mysql.com/doc/refman/8.0/en/explain.html) · [MySQL CREATE INDEX](https://dev.mysql.com/doc/refman/8.0/en/create-index.html)

1. **Capture inventory and choose inputs.** Run `SOURCE 00_inventory.sql` before DDL. Use clone rows for a high-volume store and a smaller store, an active merchant with assignments, an order in the selected tenant, a common and a selective status/category, and both title- and SKU-selective prefixes. Confirm that each case returns records before timing it. The source comments and the list below define the session inputs. IDs can be supplied as decimal strings to preserve their full width.

   | Workload group | Required session inputs in addition to `@phase3_confirm_schema` |
   | --- | --- |
   | `dashboard`, `activity` | None |
   | `merchants` | `@phase3_merchant_id`, `@phase3_email_term` |
   | `orders` | `@phase3_store_id`, `@phase3_tenant_id`, `@phase3_order_id`, `@phase3_order_status`, `@phase3_from`, `@phase3_to_exclusive` |
   | `products` | `@phase3_store_id`, `@phase3_category`, `@phase3_product_active` (`0` or `1`), `@phase3_product_term` |
   | `tenant` | `@phase3_store_id`, `@phase3_tenant_id` |
   | `all` | Inputs for all groups above |

   Set the dates as UTC `YYYY-MM-DD HH:MM:SS`. To match the API's inclusive To date on the current second-precision order timestamp, use midnight of the next day as the exclusive upper bound. Use only the raw email and product terms. The workload adds the trailing wildcard and escapes literal wildcard characters.

2. **Capture the pre-DDL baseline.** Set `@phase3_group` to a selected group (default `all`), `@phase3_offset` to 0, and `@phase3_mode` to `explain`. Run `SOURCE 01_workload.sql`. Repeat with `select` to check row identity and result size, and with `analyze` to capture actual iterator rows, loops and times on the clone. `EXPLAIN ANALYZE` executes the SELECT. `SET SESSION optimizer_switch = 'use_invisible_indexes=off';` keeps any invisible keys excluded from the baseline. Repeat on a representative available deep offset, up to 10,000.
3. **Run one candidate at a time.** Set `@phase3_candidate` to the exact experiment key in the workload table, keep the same confirmed schema, then run `SOURCE 11_create_candidate.sql`. This is DDL. Keep the candidate invisible. The script skips an existing candidate name or an equivalent full-column ascending index. Review longer overlapping indexes using the inventory before running it.
4. **Compare A and B.** Run `SOURCE 02_compare_invisible.sql` for the same mode, workload group, inputs and offset. A excludes the invisible candidate and B allows the optimizer to consider it in the same session. A candidate that is eligible may still go unused. The script requires exactly the matching experiment index on the workload tables with no other invisible indexes on those tables. It restores the session optimizer settings on normal completion. If interrupted, disconnect or explicitly reset the session before further tests. Compare the pre-DDL plan as well to spot changes from DDL or statistics.
5. **Repeat consistently.** Use the same data snapshot, MySQL version, parameters, server settings and concurrent load. Warm up both configurations, discard warm-up runs, then alternate A/B and B/A order for at least 10 measured observations per case. For B/A, set the session switch on and then off, sourcing the workload after each change. Record estimated and actual rows, loops, selected index and key parts, residual filters, sorts and temporary work, server iterator times, client elapsed time, and result count. Report median and range. Save plans separately from timing samples. The harness uses representative handwritten SQL. Capture the API's emitted SQL separately if Prisma's relation loading shape differs.
6. **Check cost and roll back.** Capture the metadata again to estimate incremental storage. Record DDL duration and lock waits on the clone. Any write-throughput comparison needs a separate approved isolated experiment. Run `SOURCE 12_rollback_candidate.sql` with the same candidate and schema. It drops only the named, still-invisible, tagged nonunique BTREE index whose full ordered key columns match. MySQL DDL commits independently, so transaction rollback does not replace this script. Preserve existing keys and confirm the expected absence before the next candidate. [MySQL implicit commits](https://dev.mysql.com/doc/refman/8.0/en/implicit-commit.html)

The workload approximates Prisma's order projection using a tenant-checked store join. The API may fetch its relation separately. Compare actual emitted SQL and API latency on the clone before attributing an end-to-end change. Capture sanitized plans and aggregates. Raw SELECT results can include account emails.

## Results template

| Case | Snapshot, parameter cohort and offset | Mode and candidate | Index/key parts, plan and sort | Estimated and actual rows/loops | Median/range and sample count | Storage, DDL time and lock waits | Decision |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D01–D04, M01–M03, O01–O05, P01–P03, A01, T01–T03 | NOT RUN | Pre-DDL baseline | NOT RUN | NOT RUN | NOT RUN | NOT RUN | Pending |
| Candidate A | NOT RUN | Candidate excluded | NOT RUN | NOT RUN | NOT RUN | NOT RUN | Pending |
| Candidate B | NOT RUN | Candidate eligible | NOT RUN | NOT RUN | NOT RUN | NOT RUN | Pending |
| Post-rollback check | NOT RUN | Metadata and baseline control | NOT RUN | NOT RUN | NOT RUN | NOT RUN | Pending |

Record the server version, schema snapshot identifier, test date, optimizer settings, cache and load conditions, and any metadata discrepancy above the results when testing begins.
