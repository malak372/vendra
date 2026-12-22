#!/usr/bin/env bash

set -euo pipefail

DIR="$HOME/vendra-evidence/T07"
DB="vendra_t07_demo"

mysql_cmd() {
    mysql --login-path=vendra_backup "$@"
}

show_rows() {
    mysql_cmd --table -e "
    SELECT '$1' AS stage, COUNT(*) AS orders
    FROM ${DB}.recovery_orders;
    "
}

# 1. Isolated recovery database
mysql_cmd <<'SQL'
CREATE DATABASE vendra_t07_demo;

CREATE TABLE vendra_t07_demo.recovery_orders (
    id BIGINT UNSIGNED PRIMARY KEY,
    status VARCHAR(16),
    total DECIMAL(12,2)
) ENGINE=InnoDB;

INSERT INTO vendra_t07_demo.recovery_orders
SELECT id, status, total
FROM shopdb_full.orders
ORDER BY id LIMIT 1;
SQL

show_rows "BEFORE BACKUP"

# 2. Backup
mysqldump --login-path=vendra_backup \
    --single-transaction \
    --source-data=2 \
    --set-gtid-purged=OFF \
    --no-tablespaces \
    --databases "$DB" > "$DIR/demo-backup.sql"

read -r FILE START_POS REST <<< "$(
    mysql_cmd -N -B -e 'SHOW BINARY LOG STATUS'
)"

echo "Backup checkpoint: $FILE $START_POS"

# 3. Legitimate insert after backup
mysql_cmd -e "
INSERT INTO ${DB}.recovery_orders
SELECT id, status, total
FROM shopdb_full.orders
ORDER BY id LIMIT 1 OFFSET 1;
"

show_rows "AFTER LEGITIMATE INSERT"

read -r END_FILE STOP_POS REST <<< "$(
    mysql_cmd -N -B -e 'SHOW BINARY LOG STATUS'
)"

echo "Recovery target: $END_FILE $STOP_POS"

if [[ "$FILE" != "$END_FILE" ]]; then
    echo "Binlog rotated. Stop before deletion."
    exit 1
fi

# Prepare only the demo database's recovery events
sudo mysqlbinlog \
    --database="$DB" \
    --start-position="$START_POS" \
    --stop-position="$STOP_POS" \
    --disable-log-bin \
    "/var/lib/mysql/$FILE" \
    > "$DIR/replay.sql"

test -s "$DIR/replay.sql"

# 4. Deliberate mistake ONLY in the demo database
mysql_cmd -e "DELETE FROM ${DB}.recovery_orders;"

show_rows "AFTER ACCIDENTAL DELETE"

# 5. Recovery
RTO_START=$(date +%s%3N)

mysql_cmd < "$DIR/demo-backup.sql"

show_rows "AFTER BACKUP RESTORE"

mysql_cmd "$DB" < "$DIR/replay.sql"

show_rows "AFTER POINT-IN-TIME RECOVERY"

RECOVERED=$(mysql_cmd -N -B -e "
SELECT COUNT(*) FROM ${DB}.recovery_orders;
")

RTO_END=$(date +%s%3N)

echo "Recovery elapsed: $((RTO_END-RTO_START)) ms"

if [[ "$RECOVERED" -eq 2 ]]; then
    echo "PITR TEST PASSED"
else
    echo "PITR TEST FAILED"
    exit 1
fi
