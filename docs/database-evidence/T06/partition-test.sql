USE vendra_t06_analytics;

SELECT 'PARTITION DISTRIBUTION' AS test;

SELECT
    partition_name,
    partition_description,
    table_rows AS estimated_rows,
    ROUND((data_length + index_length)/1024/1024,2) AS size_MB
FROM information_schema.partitions
WHERE table_schema = 'vendra_t06_analytics'
AND table_name = 'orders_partitioned'
ORDER BY partition_ordinal_position;


SELECT 'TEST 1 - Single Partition' AS test;

EXPLAIN
SELECT COUNT(*), SUM(total)
FROM orders_partitioned
WHERE created_at >= '2026-09-01'
AND created_at < '2026-09-13';

EXPLAIN ANALYZE
SELECT COUNT(*), SUM(total)
FROM orders_partitioned
WHERE created_at >= '2026-09-01'
AND created_at < '2026-09-13';


SELECT 'TEST 2 - Cross Partitions' AS test;

EXPLAIN
SELECT COUNT(*), SUM(total)
FROM orders_partitioned
WHERE created_at >= '2026-06-01'
AND created_at < '2026-09-13';

EXPLAIN ANALYZE
SELECT COUNT(*), SUM(total)
FROM orders_partitioned
WHERE created_at >= '2026-06-01'
AND created_at < '2026-09-13';


SELECT 'TEST 3 - No Partition Pruning' AS test;

EXPLAIN
SELECT COUNT(*), SUM(total)
FROM orders_partitioned;

EXPLAIN ANALYZE
SELECT COUNT(*), SUM(total)
FROM orders_partitioned;
