-- Read-only A/B. Run after creating one candidate, in the mysql client.
-- Changes only the session optimizer switch and restores it when finished.
SET @p3_clone_ok = 0, @p3_owned = 0;
SOURCE 10_candidate_metadata.sql;

SELECT COUNT(*) INTO @p3_other_invisible
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = DATABASE() AND IS_VISIBLE = 'NO'
  AND TABLE_NAME IN ('app_users','merchant_assignments','orders','order_items','products','stores','tenants','events')
  AND NOT (TABLE_NAME = @p3_table AND INDEX_NAME = @p3_index);

SET @p3_compare_blocked = NOT (@p3_clone_ok = 1 AND @p3_owned = 1 AND @p3_other_invisible = 0);
SELECT IF(@p3_compare_blocked, 'SKIPPED: use a clone with one matching candidate and no competing invisible indexes on workload tables',
          'A/B: same snapshot and parameters, one invisible candidate') AS decision;
SET @p3_saved_optimizer_switch = @@session.optimizer_switch;

SET SESSION optimizer_switch = 'use_invisible_indexes=off';
SELECT 'A: candidate excluded' AS comparison;
SOURCE 01_workload.sql;

SET SESSION optimizer_switch = 'use_invisible_indexes=on';
SELECT 'B: candidate eligible' AS comparison;
SOURCE 01_workload.sql;

SET SESSION optimizer_switch = @p3_saved_optimizer_switch;
SET @p3_compare_blocked = 0;
