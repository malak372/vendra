-- READ ONLY: confirm the 3 new tables exist after the approved installation.
SELECT table_name FROM information_schema.tables
WHERE table_schema='shopdb'
  AND table_name IN ('app_users','merchant_assignments','app_order_ownership')
ORDER BY table_name;
SELECT COUNT(*) AS auth_users FROM shopdb.app_users;
SELECT COUNT(*) AS merchant_links FROM shopdb.merchant_assignments;
SELECT COUNT(*) AS owned_orders FROM shopdb.app_order_ownership;
