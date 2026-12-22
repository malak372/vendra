USE shopdb_full;

ALTER TABLE orders
    ADD INDEX idx_orders_store_created (store_id, created_at),
    ADD INDEX idx_orders_number (order_number),
    ALGORITHM=INPLACE,
    LOCK=NONE;
