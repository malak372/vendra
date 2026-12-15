-- DDL ONLY. mysql client working directory must be backend/sql/indexing.
-- Drops one still-invisible Phase 3A index only if name, marker, type and
-- full ordered key parts match the allowlist on the confirmed isolated clone.
SET @p3_clone_ok = 0, @p3_owned = 0;
SOURCE 10_candidate_metadata.sql;

SET @p3_drop_ok = @p3_clone_ok = 1 AND @p3_owned = 1;
SELECT DATABASE() AS selected_schema, @phase3_candidate AS candidate, @p3_index AS index_name,
       IF(@p3_drop_ok, 'Dropping the matching experiment index',
          'SKIPPED: clone confirmation or experiment index fingerprint did not match') AS decision;
SET @p3_ddl = IF(@p3_drop_ok,
  CONCAT('DROP INDEX ', @p3_index, ' ON ', @p3_table),
  'SELECT ''No index dropped'' AS outcome');
PREPARE p3_ddl FROM @p3_ddl;
EXECUTE p3_ddl;
DEALLOCATE PREPARE p3_ddl;

SELECT COUNT(*) AS remaining_key_parts
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @p3_table AND INDEX_NAME = @p3_index;
