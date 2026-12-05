-- Vendra: product images + wishlist + reviews. SAFE TO RE-RUN.
-- REVIEW with your team and take a backup first (shopdb is shared).
-- Adds ONLY nullable columns / new tables. Never drops or changes existing data.
-- Run the WHOLE script in DBeaver with Alt+X (Execute script). The backend picks
-- the changes up automatically within one minute (no restart needed).
USE shopdb;

-- 1) products.image_url (only if missing)
SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND COLUMN_NAME = 'image_url') = 0,
  'ALTER TABLE products ADD COLUMN image_url VARCHAR(2048) NULL',
  'SELECT ''products.image_url already exists''');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 2) products.description (only if missing) — optional text shown on the product page
SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND COLUMN_NAME = 'description') = 0,
  'ALTER TABLE products ADD COLUMN description TEXT NULL',
  'SELECT ''products.description already exists''');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 3) stores.logo_url (only if missing)
SET @sql := IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'stores' AND COLUMN_NAME = 'logo_url') = 0,
  'ALTER TABLE stores ADD COLUMN logo_url VARCHAR(2048) NULL',
  'SELECT ''stores.logo_url already exists''');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 4) wishlist + reviews (app-owned tables; need app_users from sql/01)
CREATE TABLE IF NOT EXISTS wishlist (
  user_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, product_id),
  KEY idx_wishlist_product (product_id),
  CONSTRAINT fk_wishlist_app_user FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reviews (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  comment TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_review_product_user (product_id, user_id),
  KEY idx_reviews_product_created (product_id, created_at),
  CONSTRAINT fk_review_app_user FOREIGN KEY (user_id) REFERENCES app_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5) OPTIONAL: give a real photo to some products (example — edit the URLs/ids)
-- UPDATE products SET image_url = 'https://example.com/images/bracelet.jpg' WHERE id = 123;
-- UPDATE products SET image_url = 'https://example.com/images/books.jpg' WHERE category = 'Books' AND image_url IS NULL;

-- Check: the backend reports what it sees at  http://localhost:4000/api/schema-health
