USE shopdb_full;

ALTER TABLE orders
    ADD INDEX idx_orders_store_status_created
        (store_id, status, created_at),
    ADD INDEX idx_orders_store_city_created
        (store_id, shipping_city, created_at),
    ADD INDEX idx_orders_created_status_total
        (created_at, status, total),
    ALGORITHM=INPLACE,
    LOCK=NONE;

ALTER TABLE customers
    ADD INDEX idx_customers_store_lastname
        (store_id, last_name),
    ALGORITHM=INPLACE,
    LOCK=NONE;
