-- Read-only workload, confirmed isolated MySQL 8.0.21+ or 8.4 clone only.
-- explain = estimated JSON plan, analyze = executes SELECT and shows TREE,
-- select = executes SELECT and returns rows. See INDEXING_REPORT.md for inputs.
SET @p3_mode = COALESCE(@phase3_mode, 'explain');
SET @p3_group = COALESCE(@phase3_group, 'all');
SET @p3_offset = COALESCE(@phase3_offset, 0);
SET @p3_store_ok = COALESCE(REGEXP_LIKE(CAST(@phase3_store_id AS CHAR), '^[1-9][0-9]{0,9}$')
  AND CAST(@phase3_store_id AS UNSIGNED) <= 4294967295, 0);
SET @p3_tenant_ok = COALESCE(REGEXP_LIKE(CAST(@phase3_tenant_id AS CHAR), '^[1-9][0-9]{0,9}$')
  AND CAST(@phase3_tenant_id AS UNSIGNED) <= 4294967295, 0);
SET @p3_order_ok = COALESCE(
  REGEXP_LIKE(CAST(@phase3_order_id AS CHAR), '^[1-9][0-9]{0,19}$')
  AND CAST(@phase3_order_id AS DECIMAL(20,0)) <= 18446744073709551615
  AND @phase3_order_status IN ('pending','paid','fulfilled','shipped','delivered','cancelled','refunded')
  AND CAST(@phase3_from AS DATETIME) < CAST(@phase3_to_exclusive AS DATETIME), 0);
SET @p3_merchant_ok = COALESCE(
  REGEXP_LIKE(CAST(@phase3_merchant_id AS CHAR), '^[1-9][0-9]{0,19}$')
  AND CAST(@phase3_merchant_id AS DECIMAL(20,0)) <= 18446744073709551615
  AND CHAR_LENGTH(@phase3_email_term) BETWEEN 1 AND 190, 0);
SET @p3_product_ok = COALESCE(
  CHAR_LENGTH(@phase3_category) BETWEEN 1 AND 60
  AND CHAR_LENGTH(@phase3_product_term) BETWEEN 1 AND 100
  AND CAST(@phase3_product_active AS CHAR) IN ('0','1'), 0);
SET @p3_workload_ok = COALESCE(
  BINARY DATABASE() = BINARY @phase3_confirm_schema
  AND REGEXP_LIKE(DATABASE(), '^[a-z0-9_]+_phase3a_dev$', 'c')
  AND VERSION() NOT LIKE '%MariaDB%'
  AND REGEXP_LIKE(CAST(@p3_offset AS CHAR), '^[0-9]{1,5}$')
  AND CAST(@p3_offset AS UNSIGNED) <= 10000
  AND @p3_group IN ('all','dashboard','merchants','orders','products','activity','tenant')
  AND (@p3_group NOT IN ('all','merchants') OR @p3_merchant_ok)
  AND (@p3_group NOT IN ('all','orders','products','tenant') OR @p3_store_ok)
  AND (@p3_group NOT IN ('all','orders','tenant') OR @p3_tenant_ok)
  AND (@p3_group NOT IN ('all','orders') OR @p3_order_ok)
  AND (@p3_group NOT IN ('all','products') OR @p3_product_ok)
  AND COALESCE(@p3_compare_blocked, 0) = 0, 0);
SET @p3_prefix = IF(@p3_workload_ok, CASE @p3_mode
  WHEN 'explain' THEN 'EXPLAIN FORMAT=JSON '
  WHEN 'analyze' THEN 'EXPLAIN ANALYZE FORMAT=TREE '
  WHEN 'select' THEN ''
  ELSE NULL
END, NULL);
SET @p3_page = CONCAT(' LIMIT 21 OFFSET ', CAST(@p3_offset AS UNSIGNED));
SET @p3_standard_page = CONCAT(' LIMIT 20 OFFSET ', CAST(@p3_offset AS UNSIGNED));
SET @p3_email_prefix = CONCAT(REPLACE(REPLACE(REPLACE(@phase3_email_term, '=', '=='), '%', '=%'), '_', '=_'), '%');
SET @p3_product_prefix = CONCAT(REPLACE(REPLACE(REPLACE(@phase3_product_term, '=', '=='), '%', '=%'), '_', '=_'), '%');
SELECT DATABASE() AS selected_schema, @p3_mode AS mode, @p3_group AS workload_group,
       @p3_offset AS row_offset, CONCAT_WS(' / ', @phase3_tenant_id, @phase3_store_id) AS tenant_store,
       IF(@p3_prefix IS NULL, 'SKIPPED: clone confirmation, mode or parameters are invalid', 'Ready') AS decision;

-- D01 Stores
SET @p3_sql = IF(@p3_group IN ('all','dashboard') AND @p3_prefix IS NOT NULL,
  CONCAT(@p3_prefix, 'SELECT COUNT(*) AS total FROM stores'),
  'SELECT NULL WHERE FALSE');
SELECT 'D01 Stores' AS workload WHERE @p3_group IN ('all','dashboard') AND @p3_prefix IS NOT NULL;
PREPARE p3_read FROM @p3_sql;
EXECUTE p3_read;
DEALLOCATE PREPARE p3_read;

-- D02 Products
SET @p3_sql = IF(@p3_group IN ('all','dashboard') AND @p3_prefix IS NOT NULL,
  CONCAT(@p3_prefix, 'SELECT COUNT(*) AS total FROM products'),
  'SELECT NULL WHERE FALSE');
SELECT 'D02 Products' AS workload WHERE @p3_group IN ('all','dashboard') AND @p3_prefix IS NOT NULL;
PREPARE p3_read FROM @p3_sql;
EXECUTE p3_read;
DEALLOCATE PREPARE p3_read;

-- D03 Orders
SET @p3_sql = IF(@p3_group IN ('all','dashboard') AND @p3_prefix IS NOT NULL,
  CONCAT(@p3_prefix, 'SELECT COUNT(*) AS total FROM orders'),
  'SELECT NULL WHERE FALSE');
SELECT 'D03 Orders' AS workload WHERE @p3_group IN ('all','dashboard') AND @p3_prefix IS NOT NULL;
PREPARE p3_read FROM @p3_sql;
EXECUTE p3_read;
DEALLOCATE PREPARE p3_read;

-- D04 Tenants
SET @p3_sql = IF(@p3_group IN ('all','dashboard') AND @p3_prefix IS NOT NULL,
  CONCAT(@p3_prefix, 'SELECT COUNT(*) AS total FROM tenants'),
  'SELECT NULL WHERE FALSE');
SELECT 'D04 Tenants' AS workload WHERE @p3_group IN ('all','dashboard') AND @p3_prefix IS NOT NULL;
PREPARE p3_read FROM @p3_sql;
EXECUTE p3_read;
DEALLOCATE PREPARE p3_read;

-- M01 Merchant list
SET @p3_sql = IF(@p3_group IN ('all','merchants') AND @p3_prefix IS NOT NULL,
  CONCAT(@p3_prefix, 'SELECT id,email,role,is_active,created_at FROM app_users
 WHERE role = ''merchant'' ORDER BY id ASC', @p3_page),
  'SELECT NULL WHERE FALSE');
SELECT 'M01 Merchant list' AS workload WHERE @p3_group IN ('all','merchants') AND @p3_prefix IS NOT NULL;
PREPARE p3_read FROM @p3_sql;
EXECUTE p3_read;
DEALLOCATE PREPARE p3_read;

-- M02 Merchant email prefix
SET @p3_sql = IF(@p3_group IN ('all','merchants') AND @p3_prefix IS NOT NULL,
  CONCAT(@p3_prefix, 'SELECT id,email,role,is_active,created_at FROM app_users
 WHERE role = ''merchant'' AND email LIKE @p3_email_prefix ESCAPE ''='' ORDER BY id ASC', @p3_page),
  'SELECT NULL WHERE FALSE');
SELECT 'M02 Merchant email prefix' AS workload WHERE @p3_group IN ('all','merchants') AND @p3_prefix IS NOT NULL;
PREPARE p3_read FROM @p3_sql;
EXECUTE p3_read;
DEALLOCATE PREPARE p3_read;

-- M03 Assignments by merchant
SET @p3_sql = IF(@p3_group IN ('all','merchants') AND @p3_prefix IS NOT NULL,
  CONCAT(@p3_prefix, 'SELECT a.store_id AS id,a.store_id,a.tenant_id,s.name AS store_name,s.slug AS store_slug
 FROM merchant_assignments AS a
 JOIN app_users AS u ON u.id = a.user_id AND u.role = ''merchant''
 LEFT JOIN stores AS s ON s.id = a.store_id AND s.tenant_id = a.tenant_id
 WHERE a.user_id = CAST(@phase3_merchant_id AS UNSIGNED)
 ORDER BY a.store_id ASC', @p3_page),
  'SELECT NULL WHERE FALSE');
SELECT 'M03 Assignments by merchant' AS workload WHERE @p3_group IN ('all','merchants') AND @p3_prefix IS NOT NULL;
PREPARE p3_read FROM @p3_sql;
EXECUTE p3_read;
DEALLOCATE PREPARE p3_read;

-- O01 Admin order overview list
SET @p3_sql = IF(@p3_group IN ('all','orders') AND @p3_prefix IS NOT NULL,
  CONCAT(@p3_prefix, 'SELECT o.id,o.order_number,o.store_id,o.tenant_id,o.status,o.channel,o.currency,
        o.total,o.subtotal,o.shipping_fee,o.discount,o.item_count,o.created_at,o.updated_at,
        s.name AS store_name
 FROM orders AS o LEFT JOIN stores AS s ON s.id = o.store_id AND s.tenant_id = o.tenant_id
 ORDER BY o.id DESC', @p3_page),
  'SELECT NULL WHERE FALSE');
SELECT 'O01 Admin order overview list' AS workload WHERE @p3_group IN ('all','orders') AND @p3_prefix IS NOT NULL;
PREPARE p3_read FROM @p3_sql;
EXECUTE p3_read;
DEALLOCATE PREPARE p3_read;

-- O02 Admin orders by store, status and date
SET @p3_sql = IF(@p3_group IN ('all','orders') AND @p3_prefix IS NOT NULL,
  CONCAT(@p3_prefix, 'SELECT o.id,o.order_number,o.store_id,o.tenant_id,o.status,o.channel,o.currency,
        o.total,o.subtotal,o.shipping_fee,o.discount,o.item_count,o.created_at,o.updated_at,
        s.name AS store_name
 FROM orders AS o LEFT JOIN stores AS s ON s.id = o.store_id AND s.tenant_id = o.tenant_id
 WHERE o.store_id = CAST(@phase3_store_id AS UNSIGNED) AND o.status = @phase3_order_status
   AND o.created_at >= CAST(@phase3_from AS DATETIME)
   AND o.created_at < CAST(@phase3_to_exclusive AS DATETIME)
 ORDER BY o.id DESC', @p3_page),
  'SELECT NULL WHERE FALSE');
SELECT 'O02 Admin orders by store, status and date' AS workload WHERE @p3_group IN ('all','orders') AND @p3_prefix IS NOT NULL;
PREPARE p3_read FROM @p3_sql;
EXECUTE p3_read;
DEALLOCATE PREPARE p3_read;

-- O03 Admin orders by store and date
SET @p3_sql = IF(@p3_group IN ('all','orders') AND @p3_prefix IS NOT NULL,
  CONCAT(@p3_prefix, 'SELECT o.id,o.order_number,o.store_id,o.tenant_id,o.status,o.channel,o.currency,
        o.total,o.subtotal,o.shipping_fee,o.discount,o.item_count,o.created_at,o.updated_at,
        s.name AS store_name
 FROM orders AS o LEFT JOIN stores AS s ON s.id = o.store_id AND s.tenant_id = o.tenant_id
 WHERE o.store_id = CAST(@phase3_store_id AS UNSIGNED) AND o.created_at >= CAST(@phase3_from AS DATETIME)
   AND o.created_at < CAST(@phase3_to_exclusive AS DATETIME)
 ORDER BY o.id DESC', @p3_page),
  'SELECT NULL WHERE FALSE');
SELECT 'O03 Admin orders by store and date' AS workload WHERE @p3_group IN ('all','orders') AND @p3_prefix IS NOT NULL;
PREPARE p3_read FROM @p3_sql;
EXECUTE p3_read;
DEALLOCATE PREPARE p3_read;

-- O04 Admin order detail
SET @p3_sql = IF(@p3_group IN ('all','orders') AND @p3_prefix IS NOT NULL,
  CONCAT(@p3_prefix, 'SELECT o.id,o.order_number,o.store_id,o.tenant_id,o.status,o.channel,o.currency,
        o.total,o.subtotal,o.shipping_fee,o.discount,o.item_count,o.created_at,o.updated_at,
        s.name AS store_name
 FROM orders AS o LEFT JOIN stores AS s ON s.id = o.store_id AND s.tenant_id = o.tenant_id
 WHERE o.id = CAST(@phase3_order_id AS UNSIGNED)'),
  'SELECT NULL WHERE FALSE');
SELECT 'O04 Admin order detail' AS workload WHERE @p3_group IN ('all','orders') AND @p3_prefix IS NOT NULL;
PREPARE p3_read FROM @p3_sql;
EXECUTE p3_read;
DEALLOCATE PREPARE p3_read;

-- O05 Order items by order and tenant
SET @p3_sql = IF(@p3_group IN ('all','orders') AND @p3_prefix IS NOT NULL,
  CONCAT(@p3_prefix, 'SELECT id,product_id,quantity,unit_price,line_total FROM order_items
 WHERE order_id = CAST(@phase3_order_id AS UNSIGNED)
   AND tenant_id = CAST(@phase3_tenant_id AS UNSIGNED)
 ORDER BY id ASC', @p3_page),
  'SELECT NULL WHERE FALSE');
SELECT 'O05 Order items by order and tenant' AS workload WHERE @p3_group IN ('all','orders') AND @p3_prefix IS NOT NULL;
PREPARE p3_read FROM @p3_sql;
EXECUTE p3_read;
DEALLOCATE PREPARE p3_read;

-- P01 Admin inventory by store, category and status
SET @p3_sql = IF(@p3_group IN ('all','products') AND @p3_prefix IS NOT NULL,
  CONCAT(@p3_prefix, 'SELECT p.id,p.tenant_id,p.store_id,s.name AS store_name,s.currency,p.sku,p.title,
        p.category,p.price,p.old_price,p.stock_qty,p.is_active,p.created_at
 FROM products AS p LEFT JOIN stores AS s ON s.id = p.store_id AND s.tenant_id = p.tenant_id
 WHERE p.store_id = CAST(@phase3_store_id AS UNSIGNED) AND p.category = @phase3_category
   AND p.is_active = CAST(@phase3_product_active AS UNSIGNED)
 ORDER BY p.id DESC', @p3_page),
  'SELECT NULL WHERE FALSE');
SELECT 'P01 Admin inventory by store, category and status' AS workload WHERE @p3_group IN ('all','products') AND @p3_prefix IS NOT NULL;
PREPARE p3_read FROM @p3_sql;
EXECUTE p3_read;
DEALLOCATE PREPARE p3_read;

-- P02 Store inventory prefix across title or SKU
SET @p3_sql = IF(@p3_group IN ('all','products') AND @p3_prefix IS NOT NULL,
  CONCAT(@p3_prefix, 'SELECT p.id,p.tenant_id,p.store_id,s.name AS store_name,s.currency,p.sku,p.title,
        p.category,p.price,p.old_price,p.stock_qty,p.is_active,p.created_at
 FROM products AS p LEFT JOIN stores AS s ON s.id = p.store_id AND s.tenant_id = p.tenant_id
 WHERE p.store_id = CAST(@phase3_store_id AS UNSIGNED) AND p.is_active = CAST(@phase3_product_active AS UNSIGNED)
   AND (p.sku LIKE @p3_product_prefix ESCAPE ''='' OR p.title LIKE @p3_product_prefix ESCAPE ''='')
 ORDER BY p.id DESC', @p3_page),
  'SELECT NULL WHERE FALSE');
SELECT 'P02 Store inventory prefix across title or SKU' AS workload WHERE @p3_group IN ('all','products') AND @p3_prefix IS NOT NULL;
PREPARE p3_read FROM @p3_sql;
EXECUTE p3_read;
DEALLOCATE PREPARE p3_read;

-- P03 Global inventory prefix across title or SKU
SET @p3_sql = IF(@p3_group IN ('all','products') AND @p3_prefix IS NOT NULL,
  CONCAT(@p3_prefix, 'SELECT p.id,p.tenant_id,p.store_id,s.name AS store_name,s.currency,p.sku,p.title,
        p.category,p.price,p.old_price,p.stock_qty,p.is_active,p.created_at
 FROM products AS p LEFT JOIN stores AS s ON s.id = p.store_id AND s.tenant_id = p.tenant_id
 WHERE (p.sku LIKE @p3_product_prefix ESCAPE ''='' OR p.title LIKE @p3_product_prefix ESCAPE ''='')
 ORDER BY p.id DESC', @p3_page),
  'SELECT NULL WHERE FALSE');
SELECT 'P03 Global inventory prefix across title or SKU' AS workload WHERE @p3_group IN ('all','products') AND @p3_prefix IS NOT NULL;
PREPARE p3_read FROM @p3_sql;
EXECUTE p3_read;
DEALLOCATE PREPARE p3_read;

-- A01 Marketplace activity newest IDs first
SET @p3_sql = IF(@p3_group IN ('all','activity') AND @p3_prefix IS NOT NULL,
  CONCAT(@p3_prefix, 'SELECT id,store_id,tenant_id,event_type,product_id,order_id,occurred_at
 FROM events ORDER BY id DESC', @p3_standard_page),
  'SELECT NULL WHERE FALSE');
SELECT 'A01 Marketplace activity newest IDs first' AS workload WHERE @p3_group IN ('all','activity') AND @p3_prefix IS NOT NULL;
PREPARE p3_read FROM @p3_sql;
EXECUTE p3_read;
DEALLOCATE PREPARE p3_read;

-- T01 Verify tenant/store ownership
SET @p3_sql = IF(@p3_group IN ('all','tenant') AND @p3_prefix IS NOT NULL,
  CONCAT(@p3_prefix, 'SELECT id FROM stores
 WHERE id = CAST(@phase3_store_id AS UNSIGNED) AND tenant_id = CAST(@phase3_tenant_id AS UNSIGNED) LIMIT 1'),
  'SELECT NULL WHERE FALSE');
SELECT 'T01 Verify tenant/store ownership' AS workload WHERE @p3_group IN ('all','tenant') AND @p3_prefix IS NOT NULL;
PREPARE p3_read FROM @p3_sql;
EXECUTE p3_read;
DEALLOCATE PREPARE p3_read;

-- T02 Merchant tenant/store order list
SET @p3_sql = IF(@p3_group IN ('all','tenant') AND @p3_prefix IS NOT NULL,
  CONCAT(@p3_prefix, 'SELECT id,order_number,status,total,item_count,created_at FROM orders
 WHERE store_id = CAST(@phase3_store_id AS UNSIGNED) AND tenant_id = CAST(@phase3_tenant_id AS UNSIGNED)
 ORDER BY id DESC', @p3_standard_page),
  'SELECT NULL WHERE FALSE');
SELECT 'T02 Merchant tenant/store order list' AS workload WHERE @p3_group IN ('all','tenant') AND @p3_prefix IS NOT NULL;
PREPARE p3_read FROM @p3_sql;
EXECUTE p3_read;
DEALLOCATE PREPARE p3_read;

-- T03 Merchant tenant/store product list
SET @p3_sql = IF(@p3_group IN ('all','tenant') AND @p3_prefix IS NOT NULL,
  CONCAT(@p3_prefix, 'SELECT id,tenant_id,store_id,sku,title,category,price,stock_qty,is_active,
        created_at,description,old_price,image_url
 FROM products
 WHERE store_id = CAST(@phase3_store_id AS UNSIGNED) AND tenant_id = CAST(@phase3_tenant_id AS UNSIGNED)
 ORDER BY id ASC', @p3_standard_page),
  'SELECT NULL WHERE FALSE');
SELECT 'T03 Merchant tenant/store product list' AS workload WHERE @p3_group IN ('all','tenant') AND @p3_prefix IS NOT NULL;
PREPARE p3_read FROM @p3_sql;
EXECUTE p3_read;
DEALLOCATE PREPARE p3_read;
