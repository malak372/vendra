-- Run ONLY after cloning the course 8-table SCHEMA into a dedicated test DB.
USE shopdb_vendra_dev;
START TRANSACTION;
INSERT INTO tenants(name,plan,country_code,created_at) VALUES ('Vendra Dev Tenant','basic','PS',NOW());
SET @test_tenant_id := LAST_INSERT_ID();
INSERT INTO stores(tenant_id,name,slug,currency,created_at) VALUES (@test_tenant_id,'Vendra Dev Store',CONCAT('vendra-demo-',@test_tenant_id),'USD',NOW());
SET @test_store_id := LAST_INSERT_ID();
INSERT INTO products(tenant_id,store_id,sku,title,category,price,stock_qty,is_active,created_at) VALUES
(@test_tenant_id,@test_store_id,'DEMO-001','Demo Notebook','Stationery',12.50,40,1,NOW()),
(@test_tenant_id,@test_store_id,'DEMO-002','Demo Water Bottle','Accessories',8.90,25,1,NOW());
COMMIT;
SELECT @test_tenant_id AS tenant_id,@test_store_id AS store_id;
