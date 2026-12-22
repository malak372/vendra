USE shopdb_full;

SELECT @@transaction_isolation AS isolation_level;

START TRANSACTION;

SET @pid = (
    SELECT id
    FROM products
    WHERE stock_qty >= 2
    ORDER BY id
    LIMIT 1
);

SELECT 'BEFORE' AS stage, id, stock_qty
FROM products
WHERE id = @pid
FOR UPDATE;

UPDATE products
SET stock_qty = stock_qty - 2
WHERE id = @pid;

SELECT 'INSIDE TRANSACTION' AS stage, id, stock_qty
FROM products
WHERE id = @pid;

ROLLBACK;

SELECT 'AFTER ROLLBACK' AS stage, id, stock_qty
FROM products
WHERE id = @pid;
