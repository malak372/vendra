CREATE DATABASE IF NOT EXISTS vendra_t06_analytics;

USE vendra_t06_analytics;

CREATE TABLE orders_partitioned (
    id BIGINT UNSIGNED NOT NULL,
    tenant_id INT UNSIGNED NOT NULL,
    store_id INT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL,
    status VARCHAR(16) NOT NULL,
    total DECIMAL(12,2) NOT NULL,
    PRIMARY KEY (id, created_at)
)
ENGINE=InnoDB
PARTITION BY RANGE COLUMNS(created_at) (
    PARTITION p2024q3 VALUES LESS THAN ('2024-10-01'),
    PARTITION p2024q4 VALUES LESS THAN ('2025-01-01'),
    PARTITION p2025q1 VALUES LESS THAN ('2025-04-01'),
    PARTITION p2025q2 VALUES LESS THAN ('2025-07-01'),
    PARTITION p2025q3 VALUES LESS THAN ('2025-10-01'),
    PARTITION p2025q4 VALUES LESS THAN ('2026-01-01'),
    PARTITION p2026q1 VALUES LESS THAN ('2026-04-01'),
    PARTITION p2026q2 VALUES LESS THAN ('2026-07-01'),
    PARTITION p2026q3 VALUES LESS THAN ('2026-10-01'),
    PARTITION p_future VALUES LESS THAN (MAXVALUE)
);

INSERT INTO orders_partitioned
    (id, tenant_id, store_id, created_at, status, total)
SELECT id, tenant_id, store_id, created_at, status, total
FROM shopdb_full.orders
ORDER BY id;

SELECT COUNT(*) AS total_partitioned_orders
FROM orders_partitioned;
