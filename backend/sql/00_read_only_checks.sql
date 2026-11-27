-- Read-only diagnostics for existing shared course database
USE shopdb;
SELECT id,tenant_id,name,slug,currency FROM stores ORDER BY id LIMIT 10;
SELECT id,store_id,tenant_id,sku,title,price,stock_qty FROM products ORDER BY id LIMIT 10;
SELECT COUNT(*) AS stores FROM stores;
SHOW INDEX FROM products;
SHOW INDEX FROM orders;
