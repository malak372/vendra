USE shopdb_full;

START TRANSACTION;

SET @start = NOW(6);

INSERT INTO events (
    tenant_id, store_id, customer_id,
    session_id, event_type, product_id,
    order_id, device, country_code,
    properties, occurred_at
)
SELECT
    tenant_id, store_id, customer_id,
    session_id, event_type, product_id,
    order_id, device, country_code,
    properties, occurred_at
FROM events
ORDER BY id LIMIT 1000;

SELECT 'events' AS table_name,
       1 AS trial,
       ROW_COUNT() AS inserted_rows,
       TIMESTAMPDIFF(MICROSECOND, @start, NOW(6))/1000 AS elapsed_ms;

ROLLBACK;

START TRANSACTION;

SET @start = NOW(6);

INSERT INTO orders (
    tenant_id, store_id, customer_id,
    order_number, status, channel,
    currency, subtotal, shipping_fee,
    discount, total, item_count,
    shipping_city, shipping_country,
    created_at, updated_at
)
SELECT
    tenant_id, store_id, customer_id,
    order_number, status, channel,
    currency, subtotal, shipping_fee,
    discount, total, item_count,
    shipping_city, shipping_country,
    created_at, updated_at
FROM orders
ORDER BY id LIMIT 1000;

SELECT 'orders' AS table_name,
       1 AS trial,
       ROW_COUNT() AS inserted_rows,
       TIMESTAMPDIFF(MICROSECOND, @start, NOW(6))/1000 AS elapsed_ms;

ROLLBACK;

START TRANSACTION;

SET @start = NOW(6);

INSERT INTO events (
    tenant_id, store_id, customer_id,
    session_id, event_type, product_id,
    order_id, device, country_code,
    properties, occurred_at
)
SELECT
    tenant_id, store_id, customer_id,
    session_id, event_type, product_id,
    order_id, device, country_code,
    properties, occurred_at
FROM events
ORDER BY id LIMIT 1000;

SELECT 'events' AS table_name,
       2 AS trial,
       ROW_COUNT() AS inserted_rows,
       TIMESTAMPDIFF(MICROSECOND, @start, NOW(6))/1000 AS elapsed_ms;

ROLLBACK;

START TRANSACTION;

SET @start = NOW(6);

INSERT INTO orders (
    tenant_id, store_id, customer_id,
    order_number, status, channel,
    currency, subtotal, shipping_fee,
    discount, total, item_count,
    shipping_city, shipping_country,
    created_at, updated_at
)
SELECT
    tenant_id, store_id, customer_id,
    order_number, status, channel,
    currency, subtotal, shipping_fee,
    discount, total, item_count,
    shipping_city, shipping_country,
    created_at, updated_at
FROM orders
ORDER BY id LIMIT 1000;

SELECT 'orders' AS table_name,
       2 AS trial,
       ROW_COUNT() AS inserted_rows,
       TIMESTAMPDIFF(MICROSECOND, @start, NOW(6))/1000 AS elapsed_ms;

ROLLBACK;

START TRANSACTION;

SET @start = NOW(6);

INSERT INTO events (
    tenant_id, store_id, customer_id,
    session_id, event_type, product_id,
    order_id, device, country_code,
    properties, occurred_at
)
SELECT
    tenant_id, store_id, customer_id,
    session_id, event_type, product_id,
    order_id, device, country_code,
    properties, occurred_at
FROM events
ORDER BY id LIMIT 1000;

SELECT 'events' AS table_name,
       3 AS trial,
       ROW_COUNT() AS inserted_rows,
       TIMESTAMPDIFF(MICROSECOND, @start, NOW(6))/1000 AS elapsed_ms;

ROLLBACK;

START TRANSACTION;

SET @start = NOW(6);

INSERT INTO orders (
    tenant_id, store_id, customer_id,
    order_number, status, channel,
    currency, subtotal, shipping_fee,
    discount, total, item_count,
    shipping_city, shipping_country,
    created_at, updated_at
)
SELECT
    tenant_id, store_id, customer_id,
    order_number, status, channel,
    currency, subtotal, shipping_fee,
    discount, total, item_count,
    shipping_city, shipping_country,
    created_at, updated_at
FROM orders
ORDER BY id LIMIT 1000;

SELECT 'orders' AS table_name,
       3 AS trial,
       ROW_COUNT() AS inserted_rows,
       TIMESTAMPDIFF(MICROSECOND, @start, NOW(6))/1000 AS elapsed_ms;

ROLLBACK;
