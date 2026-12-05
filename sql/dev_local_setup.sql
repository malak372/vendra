-- LOCAL DEVELOPMENT DATABASE (shopdb_vendra_dev) — NOT for the shared course shopdb.
-- Creates a disposable copy of the 8 course tables + Vendra app tables, with demo data.
-- Usage:  mysql -u root -p < sql/dev_local_setup.sql
-- Demo shopper login: demo@vendra.dev / demo-pass-123
CREATE DATABASE IF NOT EXISTS shopdb_vendra_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE shopdb_vendra_dev;
-- Local dev clone of the 8 course tables (mirrors prisma/schema.prisma, incl. 04 columns)
CREATE TABLE tenants (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, name VARCHAR(120) NOT NULL, plan ENUM('basic','pro','enterprise') NOT NULL DEFAULT 'basic', country_code CHAR(2) NOT NULL, created_at DATETIME NOT NULL) ENGINE=InnoDB;
CREATE TABLE stores (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, tenant_id INT UNSIGNED NOT NULL, name VARCHAR(120) NOT NULL, slug VARCHAR(120) NOT NULL, currency CHAR(3) NOT NULL DEFAULT 'USD', created_at DATETIME NOT NULL, logo_url VARCHAR(2048) NULL, UNIQUE KEY uq_stores_slug(slug), CONSTRAINT fk_stores_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id)) ENGINE=InnoDB;
CREATE TABLE products (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, tenant_id INT UNSIGNED NOT NULL, store_id INT UNSIGNED NOT NULL, sku VARCHAR(40) NOT NULL, title VARCHAR(200) NOT NULL, category VARCHAR(60) NOT NULL, price DECIMAL(10,2) NOT NULL, stock_qty INT NOT NULL DEFAULT 0, is_active TINYINT(1) NOT NULL DEFAULT 1, created_at DATETIME NOT NULL, description TEXT NULL, old_price DECIMAL(10,2) NULL, image_url VARCHAR(2048) NULL, UNIQUE KEY uq_products_store_sku(store_id,sku), CONSTRAINT fk_products_store FOREIGN KEY (store_id) REFERENCES stores(id)) ENGINE=InnoDB;
CREATE TABLE customers (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, tenant_id INT UNSIGNED NOT NULL, store_id INT UNSIGNED NOT NULL, email VARCHAR(190) NOT NULL, first_name VARCHAR(60) NOT NULL, last_name VARCHAR(60) NOT NULL, phone VARCHAR(30) NULL, city VARCHAR(80) NULL, country_code CHAR(2) NOT NULL, created_at DATETIME NOT NULL, UNIQUE KEY uq_customers_store_email(store_id,email), CONSTRAINT fk_customers_store FOREIGN KEY (store_id) REFERENCES stores(id)) ENGINE=InnoDB;
CREATE TABLE orders (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, tenant_id INT UNSIGNED NOT NULL, store_id INT UNSIGNED NOT NULL, customer_id BIGINT UNSIGNED NOT NULL, order_number VARCHAR(24) NOT NULL, status ENUM('pending','paid','fulfilled','shipped','delivered','cancelled','refunded') NOT NULL, channel ENUM('web','mobile','pos','api') NOT NULL, currency CHAR(3) NOT NULL, subtotal DECIMAL(12,2) NOT NULL, shipping_fee DECIMAL(10,2) NOT NULL DEFAULT 0.00, discount DECIMAL(10,2) NOT NULL DEFAULT 0.00, total DECIMAL(12,2) NOT NULL, item_count SMALLINT UNSIGNED NOT NULL, shipping_city VARCHAR(80) NULL, shipping_country CHAR(2) NOT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES customers(id), CONSTRAINT fk_orders_store FOREIGN KEY (store_id) REFERENCES stores(id)) ENGINE=InnoDB;
CREATE TABLE order_items (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, tenant_id INT UNSIGNED NOT NULL, order_id BIGINT UNSIGNED NOT NULL, product_id BIGINT UNSIGNED NOT NULL, quantity SMALLINT UNSIGNED NOT NULL, unit_price DECIMAL(10,2) NOT NULL, line_total DECIMAL(12,2) NOT NULL, CONSTRAINT fk_items_order FOREIGN KEY (order_id) REFERENCES orders(id), CONSTRAINT fk_items_product FOREIGN KEY (product_id) REFERENCES products(id)) ENGINE=InnoDB;
CREATE TABLE payments (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, tenant_id INT UNSIGNED NOT NULL, order_id BIGINT UNSIGNED NOT NULL, provider ENUM('card','paypal','cod','bank_transfer','wallet') NOT NULL, status ENUM('authorized','captured','failed','refunded') NOT NULL, amount DECIMAL(12,2) NOT NULL, currency CHAR(3) NOT NULL, provider_ref VARCHAR(64) NULL, created_at DATETIME NOT NULL, CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES orders(id)) ENGINE=InnoDB;
CREATE TABLE events (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, tenant_id INT UNSIGNED NOT NULL, store_id INT UNSIGNED NOT NULL, customer_id BIGINT UNSIGNED NULL, session_id CHAR(32) NOT NULL, event_type ENUM('page_view','product_view','search','add_to_cart','remove_from_cart','checkout_started','order_placed') NOT NULL, product_id BIGINT UNSIGNED NULL, order_id BIGINT UNSIGNED NULL, device ENUM('desktop','mobile','tablet','app') NOT NULL, country_code CHAR(2) NOT NULL, properties JSON NULL, occurred_at DATETIME(3) NOT NULL) ENGINE=InnoDB;
-- VENDRA AUTH TABLES FOR THE COURSE'S EXISTING shopdb
-- No ALTER/DROP or data modification to the 8 original coursework tables.


CREATE TABLE IF NOT EXISTS app_users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('customer','merchant','admin') NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_app_users_email (email),
  KEY idx_app_users_role_active (role, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- store_id and tenant_id logically reference stores; no FK to pre-existing
-- coursework tables because that would change their delete behavior.
CREATE TABLE IF NOT EXISTS merchant_assignments (
  user_id BIGINT UNSIGNED NOT NULL,
  store_id INT UNSIGNED NOT NULL,
  tenant_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id, store_id),
  KEY idx_merchant_assignments_store (store_id, tenant_id),
  CONSTRAINT fk_assignments_app_user FOREIGN KEY (user_id)
    REFERENCES app_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS app_order_ownership (
  user_id BIGINT UNSIGNED NOT NULL,
  order_id BIGINT UNSIGNED NOT NULL,
  source_db VARCHAR(64) NOT NULL,
  store_id INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, source_db, order_id),
  UNIQUE KEY uq_app_order_source (source_db, order_id),
  KEY idx_app_order_owner_time (user_id, created_at),
  CONSTRAINT fk_order_ownership_app_user FOREIGN KEY (user_id)
    REFERENCES app_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS reviews (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  comment TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_review_product_user (product_id,user_id),
  KEY idx_reviews_product_created (product_id,created_at),
  CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT fk_review_app_user FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS wishlist (
  user_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id,product_id),
  KEY idx_wishlist_product (product_id),
  CONSTRAINT fk_wishlist_app_user FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- No cross-tenant permission is inferred from these tables. API enforces user ownership.
-- No FKs from app tables to coursework products: avoid modifying existing schema behavior.
SET NAMES utf8mb4;
START TRANSACTION;
INSERT INTO tenants(id,name,plan,country_code,created_at) VALUES (1,'Vendra Dev Tenant','basic','PS',NOW());
INSERT INTO stores(id,tenant_id,name,slug,currency,created_at) VALUES (1,1,'SoundHub','soundhub','USD',NOW());
INSERT INTO stores(id,tenant_id,name,slug,currency,created_at) VALUES (2,1,'Timeless Co.','timeless-co','USD',NOW());
INSERT INTO stores(id,tenant_id,name,slug,currency,created_at) VALUES (3,1,'Stride','stride','USD',NOW());
INSERT INTO stores(id,tenant_id,name,slug,currency,created_at) VALUES (4,1,'Optica','optica','USD',NOW());
INSERT INTO stores(id,tenant_id,name,slug,currency,created_at) VALUES (5,1,'SnapShop','snapshop','USD',NOW());
INSERT INTO stores(id,tenant_id,name,slug,currency,created_at) VALUES (6,1,'Urban Wear','urban-wear','USD',NOW());
INSERT INTO stores(id,tenant_id,name,slug,currency,created_at) VALUES (7,1,'TechZone','techzone','USD',NOW());
INSERT INTO stores(id,tenant_id,name,slug,currency,created_at) VALUES (8,1,'Glow Beauty','glow-beauty','USD',NOW());
INSERT INTO stores(id,tenant_id,name,slug,currency,created_at) VALUES (9,1,'HomeNest','homenest','USD',NOW());
INSERT INTO stores(id,tenant_id,name,slug,currency,created_at) VALUES (10,1,'Green Corner','green-corner','USD',NOW());
INSERT INTO products(id,tenant_id,store_id,sku,title,category,price,old_price,stock_qty,is_active,created_at,description,image_url) VALUES (1,1,1,'SKU-001','Wireless Headphones','Electronics',79,99,20,1,DATE_SUB(NOW(),INTERVAL 12 DAY),'Enjoy immersive sound, comfortable ear cushions and long-lasting battery life. Designed for music, work and everyday listening with a clean modern style.','/images/headPhone.png');
INSERT INTO products(id,tenant_id,store_id,sku,title,category,price,old_price,stock_qty,is_active,created_at,description,image_url) VALUES (2,1,2,'SKU-002','Classic Women Watch','Accessories',129,NULL,23,1,DATE_SUB(NOW(),INTERVAL 11 DAY),'An elegant women''s watch designed for everyday wear and special occasions, combining a timeless look with a refined modern finish.','/images/whtcheswoman.png');
INSERT INTO products(id,tenant_id,store_id,sku,title,category,price,old_price,stock_qty,is_active,created_at,description,image_url) VALUES (3,1,3,'SKU-003','Running Sneakers','Fashion',95,NULL,26,1,DATE_SUB(NOW(),INTERVAL 10 DAY),'Lightweight and comfortable sneakers made for everyday movement, workouts and casual wear.','/images/choo.png');
INSERT INTO products(id,tenant_id,store_id,sku,title,category,price,old_price,stock_qty,is_active,created_at,description,image_url) VALUES (4,1,4,'SKU-004','Summer Sunglasses','Accessories',45,NULL,29,1,DATE_SUB(NOW(),INTERVAL 9 DAY),'Stylish sunglasses with a lightweight frame and comfortable fit, perfect for sunny days and everyday looks.','https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=900&q=80');
INSERT INTO products(id,tenant_id,store_id,sku,title,category,price,old_price,stock_qty,is_active,created_at,description,image_url) VALUES (5,1,5,'SKU-005','Instant Camera','Electronics',110,NULL,32,1,DATE_SUB(NOW(),INTERVAL 8 DAY),'Capture your favorite moments and print them instantly with a compact camera designed for simple and fun photography.','https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=900&q=80');
INSERT INTO products(id,tenant_id,store_id,sku,title,category,price,old_price,stock_qty,is_active,created_at,description,image_url) VALUES (6,1,6,'SKU-006','Urban Backpack','Fashion',65,NULL,35,1,DATE_SUB(NOW(),INTERVAL 7 DAY),'A practical everyday backpack with modern styling and enough space for work, study or travel essentials.','https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=900&q=80');
INSERT INTO products(id,tenant_id,store_id,sku,title,category,price,old_price,stock_qty,is_active,created_at,description,image_url) VALUES (7,1,7,'SKU-007','Pro Laptop','Electronics',1199,NULL,38,1,DATE_SUB(NOW(),INTERVAL 6 DAY),'A powerful laptop designed for productivity, study and professional work with a premium modern build.','https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=900&q=80');
INSERT INTO products(id,tenant_id,store_id,sku,title,category,price,old_price,stock_qty,is_active,created_at,description,image_url) VALUES (8,1,8,'SKU-008','Floral Perfume','Beauty',58,68,41,1,DATE_SUB(NOW(),INTERVAL 5 DAY),'A soft floral fragrance with an elegant character, designed for a fresh and feminine everyday scent.','https://images.unsplash.com/photo-1541643600914-78b084683601?w=900&q=80');
INSERT INTO products(id,tenant_id,store_id,sku,title,category,price,old_price,stock_qty,is_active,created_at,description,image_url) VALUES (9,1,9,'SKU-009','Wooden Chair','Home',149,NULL,44,1,DATE_SUB(NOW(),INTERVAL 4 DAY),'A clean modern wooden chair designed to add warmth and simplicity to dining, office or living spaces.','https://images.unsplash.com/photo-1503602642458-232111445657?w=900&q=80');
INSERT INTO products(id,tenant_id,store_id,sku,title,category,price,old_price,stock_qty,is_active,created_at,description,image_url) VALUES (10,1,10,'SKU-010','Mini Plant','Home',22,NULL,47,1,DATE_SUB(NOW(),INTERVAL 3 DAY),'A beautiful small indoor plant that adds a fresh green touch to desks, bedrooms and living spaces.','https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=900&q=80');
INSERT INTO products(id,tenant_id,store_id,sku,title,category,price,old_price,stock_qty,is_active,created_at,description,image_url) VALUES (11,1,6,'SKU-011','Basic White Tee','Fashion',19,NULL,50,1,DATE_SUB(NOW(),INTERVAL 2 DAY),'A simple everyday white T-shirt with a comfortable fit and versatile style for casual outfits.','https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=900&q=80');
INSERT INTO products(id,tenant_id,store_id,sku,title,category,price,old_price,stock_qty,is_active,created_at,description,image_url) VALUES (12,1,8,'SKU-012','Makeup Set','Beauty',39,NULL,53,1,DATE_SUB(NOW(),INTERVAL 1 DAY),'A versatile makeup collection with essential products for creating simple everyday or more polished looks.','https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=900&q=80');
INSERT INTO app_users(id,email,password_hash,role,is_active) VALUES (1,'reviewer1@vendra.dev','$2a$10$JKs5I8GFQaytiujdfaiiUOxAlmnU4QGeRq/j0zJZf7hW2RcEC4b0i','customer',1);
INSERT INTO app_users(id,email,password_hash,role,is_active) VALUES (2,'reviewer2@vendra.dev','$2a$10$JKs5I8GFQaytiujdfaiiUOxAlmnU4QGeRq/j0zJZf7hW2RcEC4b0i','customer',1);
INSERT INTO app_users(id,email,password_hash,role,is_active) VALUES (3,'reviewer3@vendra.dev','$2a$10$JKs5I8GFQaytiujdfaiiUOxAlmnU4QGeRq/j0zJZf7hW2RcEC4b0i','customer',1);
INSERT INTO app_users(id,email,password_hash,role,is_active) VALUES (4,'reviewer4@vendra.dev','$2a$10$JKs5I8GFQaytiujdfaiiUOxAlmnU4QGeRq/j0zJZf7hW2RcEC4b0i','customer',1);
INSERT INTO app_users(id,email,password_hash,role,is_active) VALUES (5,'reviewer5@vendra.dev','$2a$10$JKs5I8GFQaytiujdfaiiUOxAlmnU4QGeRq/j0zJZf7hW2RcEC4b0i','customer',1);
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (1,1,5,'Really happy with this purchase.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (1,2,4,'Good value for the price.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (2,1,5,'Good value for the price.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (2,2,5,'Would buy again!');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (2,3,5,'Great quality, exactly as described.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (3,1,5,'Would buy again!');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (3,2,4,'Great quality, exactly as described.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (3,3,5,'Fast delivery and well packed.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (3,4,4,'Really happy with this purchase.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (4,1,5,'Great quality, exactly as described.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (5,1,5,'Fast delivery and well packed.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (5,2,4,'Really happy with this purchase.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (6,1,5,'Really happy with this purchase.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (6,2,4,'Good value for the price.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (6,3,5,'Would buy again!');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (7,1,5,'Good value for the price.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (7,2,5,'Would buy again!');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (7,3,5,'Great quality, exactly as described.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (7,4,5,'Fast delivery and well packed.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (8,1,5,'Would buy again!');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (9,1,5,'Great quality, exactly as described.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (9,2,4,'Fast delivery and well packed.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (10,1,5,'Fast delivery and well packed.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (10,2,4,'Really happy with this purchase.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (10,3,5,'Good value for the price.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (11,1,5,'Really happy with this purchase.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (11,2,4,'Good value for the price.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (11,3,5,'Would buy again!');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (11,4,4,'Great quality, exactly as described.');
INSERT INTO reviews(product_id,user_id,rating,comment) VALUES (12,1,5,'Good value for the price.');
INSERT INTO customers(id,tenant_id,store_id,email,first_name,last_name,city,country_code,created_at) VALUES (1,1,1,'seed@vendra.dev','Seed','Buyer','Nablus','PS',NOW());
INSERT INTO orders(id,tenant_id,store_id,customer_id,order_number,status,channel,currency,subtotal,total,item_count,shipping_country,created_at,updated_at) VALUES (1,1,1,1,'SEED1','delivered','web','USD',632,632,8,'PS',NOW(),NOW());
INSERT INTO order_items(tenant_id,order_id,product_id,quantity,unit_price,line_total) VALUES (1,1,1,8,79,632);
INSERT INTO orders(id,tenant_id,store_id,customer_id,order_number,status,channel,currency,subtotal,total,item_count,shipping_country,created_at,updated_at) VALUES (2,1,1,1,'SEED2','delivered','web','USD',774,774,6,'PS',NOW(),NOW());
INSERT INTO order_items(tenant_id,order_id,product_id,quantity,unit_price,line_total) VALUES (1,2,2,6,129,774);
INSERT INTO orders(id,tenant_id,store_id,customer_id,order_number,status,channel,currency,subtotal,total,item_count,shipping_country,created_at,updated_at) VALUES (3,1,1,1,'SEED3','delivered','web','USD',380,380,4,'PS',NOW(),NOW());
INSERT INTO order_items(tenant_id,order_id,product_id,quantity,unit_price,line_total) VALUES (1,3,3,4,95,380);
INSERT INTO orders(id,tenant_id,store_id,customer_id,order_number,status,channel,currency,subtotal,total,item_count,shipping_country,created_at,updated_at) VALUES (4,1,1,1,'SEED4','delivered','web','USD',90,90,2,'PS',NOW(),NOW());
INSERT INTO order_items(tenant_id,order_id,product_id,quantity,unit_price,line_total) VALUES (1,4,4,2,45,90);
INSERT INTO orders(id,tenant_id,store_id,customer_id,order_number,status,channel,currency,subtotal,total,item_count,shipping_country,created_at,updated_at) VALUES (5,1,1,1,'SEED5','delivered','web','USD',990,990,9,'PS',NOW(),NOW());
INSERT INTO order_items(tenant_id,order_id,product_id,quantity,unit_price,line_total) VALUES (1,5,5,9,110,990);
INSERT INTO orders(id,tenant_id,store_id,customer_id,order_number,status,channel,currency,subtotal,total,item_count,shipping_country,created_at,updated_at) VALUES (6,1,1,1,'SEED6','delivered','web','USD',455,455,7,'PS',NOW(),NOW());
INSERT INTO order_items(tenant_id,order_id,product_id,quantity,unit_price,line_total) VALUES (1,6,6,7,65,455);
INSERT INTO orders(id,tenant_id,store_id,customer_id,order_number,status,channel,currency,subtotal,total,item_count,shipping_country,created_at,updated_at) VALUES (7,1,1,1,'SEED7','delivered','web','USD',5995,5995,5,'PS',NOW(),NOW());
INSERT INTO order_items(tenant_id,order_id,product_id,quantity,unit_price,line_total) VALUES (1,7,7,5,1199,5995);
INSERT INTO orders(id,tenant_id,store_id,customer_id,order_number,status,channel,currency,subtotal,total,item_count,shipping_country,created_at,updated_at) VALUES (8,1,1,1,'SEED8','delivered','web','USD',174,174,3,'PS',NOW(),NOW());
INSERT INTO order_items(tenant_id,order_id,product_id,quantity,unit_price,line_total) VALUES (1,8,8,3,58,174);
INSERT INTO orders(id,tenant_id,store_id,customer_id,order_number,status,channel,currency,subtotal,total,item_count,shipping_country,created_at,updated_at) VALUES (9,1,1,1,'SEED9','delivered','web','USD',149,149,1,'PS',NOW(),NOW());
INSERT INTO order_items(tenant_id,order_id,product_id,quantity,unit_price,line_total) VALUES (1,9,9,1,149,149);
INSERT INTO orders(id,tenant_id,store_id,customer_id,order_number,status,channel,currency,subtotal,total,item_count,shipping_country,created_at,updated_at) VALUES (10,1,1,1,'SEED10','delivered','web','USD',176,176,8,'PS',NOW(),NOW());
INSERT INTO order_items(tenant_id,order_id,product_id,quantity,unit_price,line_total) VALUES (1,10,10,8,22,176);
INSERT INTO orders(id,tenant_id,store_id,customer_id,order_number,status,channel,currency,subtotal,total,item_count,shipping_country,created_at,updated_at) VALUES (11,1,1,1,'SEED11','delivered','web','USD',114,114,6,'PS',NOW(),NOW());
INSERT INTO order_items(tenant_id,order_id,product_id,quantity,unit_price,line_total) VALUES (1,11,11,6,19,114);
INSERT INTO orders(id,tenant_id,store_id,customer_id,order_number,status,channel,currency,subtotal,total,item_count,shipping_country,created_at,updated_at) VALUES (12,1,1,1,'SEED12','delivered','web','USD',156,156,4,'PS',NOW(),NOW());
INSERT INTO order_items(tenant_id,order_id,product_id,quantity,unit_price,line_total) VALUES (1,12,12,4,39,156);
COMMIT;
INSERT INTO app_users(email,password_hash,role,is_active) VALUES ('demo@vendra.dev','$2a$12$wSiM6fm0IEvMFlVzfzzCMelQFhTEeY3bFjwF0xVsMh3maYWVUMx4W','customer',1);
