USE shopdb_full;
SET @sample_session = (SELECT session_id FROM events ORDER BY id LIMIT 1);
SELECT @sample_session;

SELECT 'QUERY 1 - BEFORE' AS test;
EXPLAIN FORMAT=TREE SELECT  id, order_number, status, total, created_at FROM orders WHERE store_id = 8 ORDER BY created_at DESC LIMIT 20;
EXPLAIN ANALYZE SELECT  id, order_number, status, total, created_at FROM orders WHERE store_id = 8 ORDER BY created_at DESC LIMIT 20;

SELECT 'QUERY 2 - BEFORE' AS test;
EXPLAIN FORMAT=TREE SELECT  COUNT(*), SUM(total), AVG(total) FROM orders WHERE store_id = 16 AND created_at >= DATE_SUB('2026-09-13 00:00:00', INTERVAL 30 DAY);
EXPLAIN ANALYZE SELECT  COUNT(*), SUM(total), AVG(total) FROM orders WHERE store_id = 16 AND created_at >= DATE_SUB('2026-09-13 00:00:00', INTERVAL 30 DAY);

SELECT 'QUERY 3 - BEFORE' AS test;
EXPLAIN FORMAT=TREE SELECT  id, store_id, status, total, created_at FROM orders WHERE order_number = 'S035-00003207';
EXPLAIN ANALYZE SELECT  id, store_id, status, total, created_at FROM orders WHERE order_number = 'S035-00003207';

SELECT 'QUERY 4 - BEFORE' AS test;
EXPLAIN FORMAT=TREE SELECT id, event_type, product_id, occurred_at
FROM events WHERE session_id = @sample_session
ORDER BY occurred_at;
EXPLAIN ANALYZE SELECT id, event_type, product_id, occurred_at
FROM events WHERE session_id = @sample_session
ORDER BY occurred_at;

SELECT 'QUERY 5 - BEFORE' AS test;
EXPLAIN FORMAT=TREE SELECT  id, order_number, total, created_at FROM orders WHERE store_id = 1 AND status = 'shipped' AND created_at >= DATE_SUB('2026-09-13 00:00:00', INTERVAL 27 DAY) ORDER BY created_at DESC LIMIT 50;
EXPLAIN ANALYZE SELECT  id, order_number, total, created_at FROM orders WHERE store_id = 1 AND status = 'shipped' AND created_at >= DATE_SUB('2026-09-13 00:00:00', INTERVAL 27 DAY) ORDER BY created_at DESC LIMIT 50;

SELECT 'QUERY 6 - BEFORE' AS test;
EXPLAIN FORMAT=TREE SELECT  id, order_number, total, created_at FROM orders WHERE store_id = 2 AND shipping_city = 'Henrystad' ORDER BY created_at DESC LIMIT 50;
EXPLAIN ANALYZE SELECT  id, order_number, total, created_at FROM orders WHERE store_id = 2 AND shipping_city = 'Henrystad' ORDER BY created_at DESC LIMIT 50;

SELECT 'QUERY 7 - BEFORE' AS test;
EXPLAIN FORMAT=TREE SELECT  p.id, p.title, SUM(oi.quantity) AS qty FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN products p ON p.id = oi.product_id WHERE o.store_id = 27 AND o.created_at >= DATE_SUB('2026-09-13 00:00:00', INTERVAL 29 DAY) GROUP BY p.id, p.title ORDER BY qty DESC LIMIT 10;
EXPLAIN ANALYZE SELECT  p.id, p.title, SUM(oi.quantity) AS qty FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN products p ON p.id = oi.product_id WHERE o.store_id = 27 AND o.created_at >= DATE_SUB('2026-09-13 00:00:00', INTERVAL 29 DAY) GROUP BY p.id, p.title ORDER BY qty DESC LIMIT 10;

SELECT 'QUERY 8 - BEFORE' AS test;
EXPLAIN FORMAT=TREE SELECT  DATE(created_at) AS d, COUNT(*) AS orders_, SUM(total) AS revenue FROM orders WHERE created_at >= DATE_SUB('2026-09-13 00:00:00', INTERVAL 10 DAY) AND status IN ('paid','fulfilled','shipped','delivered') GROUP BY d ORDER BY d;
EXPLAIN ANALYZE SELECT  DATE(created_at) AS d, COUNT(*) AS orders_, SUM(total) AS revenue FROM orders WHERE created_at >= DATE_SUB('2026-09-13 00:00:00', INTERVAL 10 DAY) AND status IN ('paid','fulfilled','shipped','delivered') GROUP BY d ORDER BY d;

SELECT 'QUERY 9 - BEFORE' AS test;
EXPLAIN FORMAT=TREE SELECT  id, email, first_name, last_name FROM customers WHERE store_id = 63 AND last_name LIKE 'Dav%' LIMIT 20;
EXPLAIN ANALYZE SELECT  id, email, first_name, last_name FROM customers WHERE store_id = 63 AND last_name LIKE 'Dav%' LIMIT 20;

SELECT 'QUERY 10 - BEFORE' AS test;
EXPLAIN FORMAT=TREE SELECT store_id, COUNT(*) FROM orders GROUP BY store_id;
EXPLAIN ANALYZE SELECT store_id, COUNT(*) FROM orders GROUP BY store_id;
