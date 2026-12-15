-- Internal metadata helper. Reads the selected candidate from a static allowlist.
SET @p3_spec = CASE @phase3_candidate
  WHEN 'merchant_role' THEN JSON_ARRAY('app_users','ix_p3a_users_role_id','role,id')
  WHEN 'orders_status_date' THEN JSON_ARRAY('orders','ix_p3a_orders_store_status_date','store_id,status,created_at')
  WHEN 'orders_date' THEN JSON_ARRAY('orders','ix_p3a_orders_store_date','store_id,created_at')
  WHEN 'orders_tenant' THEN JSON_ARRAY('orders','ix_p3a_orders_tenant_store_id','tenant_id,store_id,id')
  WHEN 'products_browse' THEN JSON_ARRAY('products','ix_p3a_products_store_category_active_id','store_id,category,is_active,id')
  WHEN 'products_title' THEN JSON_ARRAY('products','ix_p3a_products_store_active_title','store_id,is_active,title')
  ELSE NULL
END;
SET @p3_table = JSON_UNQUOTE(JSON_EXTRACT(@p3_spec, '$[0]'));
SET @p3_index = JSON_UNQUOTE(JSON_EXTRACT(@p3_spec, '$[1]'));
SET @p3_columns = JSON_UNQUOTE(JSON_EXTRACT(@p3_spec, '$[2]'));
SET @p3_tag = 'vendra_phase3a_clone_experiment';

SET @p3_clone_ok = COALESCE(
  BINARY DATABASE() = BINARY @phase3_confirm_schema
  AND REGEXP_LIKE(DATABASE(), '^[a-z0-9_]+_phase3a_dev$', 'c')
  AND VERSION() NOT LIKE '%MariaDB%'
  AND EXISTS (
    SELECT 1 FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @p3_table AND ENGINE = 'InnoDB'
  ), 0);

SELECT COUNT(*) INTO @p3_name_exists
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @p3_table AND INDEX_NAME = @p3_index;

SELECT COUNT(*) INTO @p3_duplicate
FROM (
  SELECT INDEX_NAME
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @p3_table
  GROUP BY INDEX_NAME
  HAVING GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) = @p3_columns
     AND COUNT(*) = COUNT(COLUMN_NAME)
     AND SUM(SUB_PART IS NOT NULL) = 0
     AND SUM(COALESCE(COLLATION, '') <> 'A' OR INDEX_TYPE <> 'BTREE') = 0
) AS duplicate_keys;

SELECT COUNT(*) INTO @p3_owned
FROM (
  SELECT INDEX_NAME
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @p3_table AND INDEX_NAME = @p3_index
  GROUP BY INDEX_NAME
  HAVING GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) = @p3_columns
     AND COUNT(*) = COUNT(COLUMN_NAME)
     AND SUM(SUB_PART IS NOT NULL) = 0
     AND SUM(COALESCE(COLLATION, '') <> 'A' OR INDEX_TYPE <> 'BTREE'
             OR NON_UNIQUE <> 1 OR IS_VISIBLE <> 'NO'
             OR BINARY INDEX_COMMENT <> BINARY @p3_tag) = 0
) AS owned_keys;
