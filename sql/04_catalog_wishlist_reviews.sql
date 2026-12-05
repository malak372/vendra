-- REVIEW FIRST with your team and DBA. BACK UP shopdb before executing.
-- Applies to ONE approved MySQL 8.4 database, does not drop data or tables.
-- The ADD COLUMN statements are ONE-TIME operations: do not blindly rerun.
USE shopdb;

ALTER TABLE products
  ADD COLUMN description TEXT NULL,
  ADD COLUMN old_price DECIMAL(10,2) NULL,
  ADD COLUMN image_url VARCHAR(2048) NULL;

ALTER TABLE stores
  ADD COLUMN logo_url VARCHAR(2048) NULL;

-- app_users must already exist via sql/01_auth_shopdb.sql.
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
