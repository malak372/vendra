-- DDL ONLY. mysql client working directory must be backend/sql/indexing.
-- Requires the confirmed isolated clone and a candidate from the allowlist.
SET @p3_clone_ok = 0, @p3_name_exists = NULL, @p3_duplicate = NULL;
SOURCE 10_candidate_metadata.sql;

SET @p3_create_ok = @p3_clone_ok = 1 AND @p3_name_exists = 0 AND @p3_duplicate = 0;
SELECT DATABASE() AS selected_schema, @phase3_candidate AS candidate,
       @p3_index AS index_name, @p3_columns AS key_columns,
       CASE
         WHEN NOT @p3_clone_ok THEN 'SKIPPED: wrong schema, unknown candidate, or non-InnoDB target'
         WHEN @p3_name_exists > 0 THEN 'SKIPPED: index name already exists'
         WHEN @p3_duplicate > 0 THEN 'SKIPPED: equivalent full-column index already exists'
         ELSE 'Creating invisible experiment index'
       END AS decision;
SET @p3_ddl = IF(@p3_create_ok,
  CONCAT('CREATE INDEX ', @p3_index, ' ON ', @p3_table, ' (', @p3_columns,
         ') COMMENT ', QUOTE(@p3_tag), ' INVISIBLE'),
  'SELECT ''No index created'' AS outcome');
PREPARE p3_ddl FROM @p3_ddl;
EXECUTE p3_ddl;
DEALLOCATE PREPARE p3_ddl;

SELECT INDEX_NAME, SEQ_IN_INDEX, COLUMN_NAME, IS_VISIBLE, INDEX_COMMENT
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @p3_table AND INDEX_NAME = @p3_index
ORDER BY SEQ_IN_INDEX;
