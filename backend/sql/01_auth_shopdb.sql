-- VENDRA AUTH TABLES FOR THE COURSE'S EXISTING shopdb
-- STOP: Run ONLY after team + server-admin approval and a verified backup.
-- No ALTER/DROP or data modification to the 8 original coursework tables.
-- Run this in the Azure connection (not your local WSL MySQL).
-- Review output of sql/00_auth_preflight.sql BEFORE executing.
USE shopdb;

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
