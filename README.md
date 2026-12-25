# VENDRA — Multi-Tenant E-Commerce Platform

Advanced Database Systems — 10636415
An-Najah National University
Group 5 — Fall 2026

## Project Overview

VENDRA is a multi-tenant e-commerce platform supporting
customers, merchants, administrators, stores, products,
orders, payments, reviews and event analytics.

The project focuses on database scalability, query
optimization, transaction correctness, tenant isolation,
recovery and monitoring.

## Technology Stack

- MySQL 8.4 on Microsoft Azure
- Node.js and Express.js
- TypeScript
- Prisma ORM
- Redis
- Elasticsearch
- Kibana
- Docker Compose

## Database Dataset

| Table | Generated Rows |
|---|---:|
| Tenants | 180 |
| Stores | 200 |
| Products | 60,001 |
| Customers | 1,500,001 |
| Orders | 6,000,000 |
| Order Items | 14,398,957 |
| Payments | 5,975,864 |
| Events | 44,000,040 |
| Total | 71,935,243 |

Database: `shopdb_full`

These are the original generated base-table counts.
The application schema also includes five supporting tables.

## Entity Relationship Diagram

![Database ERD](docs/VENDRA_ERD.png)

Full database DDL:
[Schema SQL](docs/database-evidence/T00/schema-final.sql)

## Backend Setup

### Requirements

- Node.js and npm
- Docker Desktop
- Authorized access to the shared Azure MySQL server
- SSH credentials supplied separately

### 1. Connect to Azure MySQL

Open a separate terminal:

```bash
ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:3307:127.0.0.1:3306 -i "<SSH_KEY_PATH>" azureuser@<AZURE_VM_HOST>
```

Keep this terminal running.

### 2. Install backend dependencies

```bash
cd backend
npm ci
```

### 3. Configure environment

Create `backend/.env` using `.env.example` as a reference.

The shared database connection must target `shopdb_full`
through the SSH tunnel.

Example configuration:

```env
PORT=4000

DATABASE_URL="mysql://USERNAME:PASSWORD@127.0.0.1:3307/shopdb_full"
DATABASE_HOST=127.0.0.1
DATABASE_PORT=3307
DATABASE_NAME=shopdb_full

REDIS_URL=redis://127.0.0.1:6379
ELASTICSEARCH_URL=http://127.0.0.1:9200
ELASTICSEARCH_INDEX=vendra-products-full

ENABLE_WRITES=false
ENABLE_AUTH_WRITES=false
ENABLE_FULL_DATASET_WRITES=false
```

Supply the remaining required credentials privately.
URL-encode special characters in DATABASE_URL passwords.

Never commit real credentials, private keys or .env files.
Enable database writes only for authorized controlled tests.

### 4. Start supporting services

```bash
docker compose -f infra/docker-compose.yml up -d redis elasticsearch kibana
```

### 5. Generate Prisma Client

```bash
npm run db:generate
```

### 6. Run backend checks

```bash
npm run typecheck
npm test
```

### 7. Start backend

```bash
npm run dev
```

Backend URL: http://localhost:4000

### Health and Search Endpoints

- GET /api/health
- GET /api/db-health
- GET /api/catalog/products
- GET /api/catalog/products?q=shoes&limit=5
- GET /api/stores

Elasticsearch product index:

`vendra-products-full`

If indexing is required, run the following after connecting
to the correct database and Elasticsearch instance:

```bash
npm run search:reindex
```

Kibana URL: http://localhost:5601

## Frontend Setup

The frontend uses React, React Router and Bootstrap with Vite.
Use Node.js 22.19.0 and npm for this setup. Vite requires
Node.js `^20.19.0 || >=22.12.0`.

Keep the backend running. In a separate terminal at the
repository root, install the frontend dependencies and start Vite.

```bash
npm --prefix frontend ci
npm --prefix frontend run dev
```

Vite defaults to http://localhost:5173. If that port is busy,
it tries subsequent ports and prints the selected URL.
The development server proxies `/api` requests to the Express
backend at `http://localhost:4000` unless `VITE_BACKEND_URL`
specifies another target.

Run the production build, lint check and administrator CSV
regression tests from the repository root.

```bash
npm --prefix frontend run build
npm --prefix frontend run lint
node --test frontend/tests/admin-report.test.js
```

In Windows PowerShell, use `npm.cmd` if `npm.ps1` is restricted.
A clean installation on Windows with Node.js 22.19.0 and
npm 10.9.3 used the committed lockfiles. The frontend build,
lint check and CSV tests completed successfully.

## Platform Administrator

Platform administrators monitor stores and manage account
access across tenants. The backend, MySQL and Redis must be
available. Open `/admin`. Without a valid session, the application
redirects to `/login`. Sign in with an existing authorized
administrator account to return to the requested page.
The API verifies the session and requires the `admin` role.
Account and assignment changes are disabled under the read-only
configuration above.

| Page | Route | Main functionality |
|---|---|---|
| Dashboard | `/admin` | View application user, store, product, order and tenant counts and recent activity. |
| Merchants | `/admin/merchants` | Create, activate or deactivate merchant accounts and manage store assignments. |
| Stores | `/admin/stores` | Check tenant and currency details, preview up to two merchants per store and open the full list. |
| Users | `/admin/users` | Review roles, create customer and merchant accounts and manage their sign-in access. |
| Orders | `/admin/orders` | Monitor order status and inspect totals and individual line items. |
| Products | `/admin/products` | Check inventory, prices and availability by store. |
| Activity | `/admin/activity` | Filter marketplace events by type, tenant, store and date. Security logs are separate. |
| Reports | `/admin/reports` | Compare platform counts and export available metrics and order values to CSV. |
| Settings | `/admin/settings` | View the administrator profile and save table density preferences in this browser. |

The application user count includes active and inactive
`app_users` and excludes records from `customers`. The dashboard
and reports select the 1,000 highest order IDs, then sum paid,
fulfilled, shipped and delivered order values by currency.
This sample cannot establish historical revenue because it
covers a limited set of orders and omits refund reconciliation.

### Administrator Search and Performance

Press `Ctrl+K` or `Cmd+K` for global search. In the **All** category,
an exact numeric ID triggers five primary-key lookups in one
parameterized SQL query. The server filters and paginates lists
in groups of 20. Store joins match both store and tenant IDs.

The backend caches the exact order count with its timestamp.
The first request after 15 minutes starts a background refresh.
Concurrent requests in the same server process share the refresh.
The snapshot expires after one hour. On a cache miss, other
metrics can appear while the count is pending.

For `shopdb_full`, the API now checks the saved snapshot as
soon as it starts listening. If a count is needed, it starts
in the background and can overlap sign-in. A fresh snapshot
survives a restart without another scan. The server remains
available while the count runs.

Each row records one authenticated Chrome DevTools Network
observation on `shopdb_full`. The warm dashboard displayed
an exact cached count of 6,000,000 orders.

| Operation | Observed duration |
|---|---:|
| Administrator overview | 289 ms |
| Recent activity | 471 ms |
| Global administrator search, ID 1001 | 220 ms |
| Dashboard Network Finish, warm cache | 1.00 s |

These observations measure network activity only. They do not
measure rendering time or form part of the backend search
benchmark below or the fixture tests. A separate direct
database-access measurement recorded 5.59 seconds for complete
dashboard data retrieval without a cached count, exceeding
the two-second target.

These measurements preceded startup prewarming. Three complete
warm data reads, including recent activity, averaged 293.5 ms.

### Authenticated Administrator Measurements

The server also prepares up to three connections in its existing
pool for the dashboard. A successful administrator sign-in that
returns to an administrator page skips the previous 550 ms delay.
Session and role verification still run before the page opens.

In two controlled Edge sessions on `shopdb_full`, the dashboard
displayed all five counts, currency values and recent activity.
The first measured visit after startup prewarming took 1,027.2 ms
from the administrator route opening. With a restored snapshot,
the corresponding visit took 1,157.0 ms. Including login, the
two visits took 2,635.5 and 3,190.9 ms respectively.

The final three warm navigations averaged 849.9 ms to visible
results. Three warm refreshes averaged 1,236.1 ms. In the first
session, seven searches ran three times each, including global ID
1001 and the six list filters. All 21 requests returned HTTP 200.
Matching results appeared within 941.3 ms, including the input
debounce for global search.

The two-second target was missed for the cold exact count alone
(4,146 ms) and both immediate reloads after a backend restart
(2,255.4 and 2,763.0 ms). The saved count kept its timestamp.
Two additional requests outside the measured browser trials
exceeded 11 seconds. Their display times were unavailable.

### Administrator Integration Validation

During administrator integration, all 38 tests in the full
backend suite and both frontend CSV regression tests passed.
The frontend production build and backend TypeScript typecheck
also passed. All 27 responsive checks passed using fixtures
across nine pages at desktop, tablet and mobile sizes.

Two additional tests cover startup, concurrent requests,
snapshot reuse and failure recovery. The updated backend suite
passed all 40 tests.

A further test covers connection reuse and release. All 41 backend
tests passed. Authenticated Edge checks covered all nine pages,
including navigation at tablet and mobile widths, order details,
CSV download and saved table density. Write operations were
tested in isolation.

## Database Performance Results

| Metric | Result |
|---|---|
| Baseline statement attempts/sec | 0.67 |
| Optimized statement attempts/sec | 4.34 |
| Throughput improvement | 6.45x |
| Improved top-ranked statements | 9 of 10 |
| New secondary indexes | 7 |
| Estimated additional index storage | 3.34 GiB |
| Elasticsearch indexed products | 60,001 |
| Elasticsearch search latency | 9 ms |
| Warm backend search average | 310.4 ms |
| Initial backend search request | 4,050 ms |
| Tenant isolation tests | 11/11 passed |
| Backend unit tests | 9/9 passed |
| TypeScript typecheck | Passed |

Indexing improved read performance but increased storage
and write costs. Some heavy event analytics queries still
timed out, and one top-ranked statement regressed.

The throughput measurements include statement attempts,
including timed-out queries.

## Technical Objectives and Evidence

| Objective | Evidence |
|---|---|
| Dataset setup | [T00](docs/database-evidence/T00/) |
| Performance diagnosis | [T01](docs/database-evidence/T01/) |
| Index optimization | [T02](docs/database-evidence/T02/) |
| Transactions and rollback | [T04](docs/database-evidence/T04/) |
| Deadlocks and retries | [T05](docs/database-evidence/T05/) |
| Partitioning | [T06](docs/database-evidence/T06/) |
| Backup and PITR | [T07](docs/database-evidence/T07/) |
| Replication and failover | [T08](docs/database-evidence/T08/) |
| Monitoring and alerts | [T09](docs/database-evidence/T09/) |
| Tenant isolation | [Isolation tests](docs/database-evidence/tenant-isolation/) |

## Bonus Implementations

### Elasticsearch

- Full product catalog indexed: 60,001 documents.
- Backend search integration with SQL fallback.
- Verified Elasticsearch response header.
- SQL remains authoritative for product filters.
- Index refresh is required after catalog changes.

[Elasticsearch evidence](docs/database-evidence/bonus-elasticsearch/)

### Kibana

Product analytics dashboard with category distribution,
total product count and product distribution across stores.

[Kibana evidence](docs/database-evidence/bonus-kibana/)

### GTID Replication

Two independent MySQL containers were configured with
GTID replication, delayed synchronization, catch-up
and manual failover.

[Replication evidence](docs/database-evidence/T08/)

### Horizontal Sharding

All 60,001 product rows, projected onto selected fields,
were distributed across two MySQL instances using:

`shard_id = tenant_id MOD 2`

| Shard | Products | Tenants |
|---|---:|---:|
| Shard 0 | 29,113 | 90 |
| Shard 1 | 30,888 | 90 |

Routing and cross-shard aggregation tests passed.

[Sharding evidence](docs/database-evidence/bonus-sharding/)

## Experiment Scope and Limitations

- Partitioning was demonstrated using a six-million-row
  reporting snapshot, not the live transactional table.
- Replication and sharding were separate Docker demonstrations.
- Failover was manual, not automatic production failover.
- PITR was verified on an isolated recovery database.
  Full dataset restore duration was not measured.
- Tenant isolation checks covered authenticated merchant
  reads and role-based access restrictions.
- The stock rollback and deadlock tests were database-level
  experiments. Full checkout integration testing is separate.
- Database experiments must not be rerun against the shared
  dataset without authorization.
- Raw evidence and dataset exports are retained separately.

## Security

VENDRA uses role-based authorization, merchant-store
assignments, bcrypt password hashing, Redis sessions,
transaction-based checkout and scoped database queries.

Tenant isolation was verified through eleven API access tests.

This is an academic development system, not a
production-certified deployment.

## Documentation

- Database schema: `docs/database-evidence/T00/schema-final.sql`
- ERD: `docs/VENDRA_ERD.png`
- Technical evidence: `docs/database-evidence/`
- Backend feature notes: `backend/FEATURES_ADDED.md`

