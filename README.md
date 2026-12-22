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

