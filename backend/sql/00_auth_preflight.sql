-- READ ONLY. Run in the Azure connection BEFORE requesting approval.
SELECT DATABASE() AS selected_db, @@hostname AS mysql_host,
       USER() AS login_as, CURRENT_USER() AS authenticated_as;
SHOW GRANTS FOR CURRENT_USER();
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'shopdb'
  AND table_name IN ('app_users','merchant_assignments','app_order_ownership')
ORDER BY table_name;
SELECT COUNT(*) AS existing_store_count FROM shopdb.stores;
