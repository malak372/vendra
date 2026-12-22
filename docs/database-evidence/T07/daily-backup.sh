#!/usr/bin/env bash

set -euo pipefail
umask 077

DIR="$HOME/vendra-backups/scheduled"
mkdir -p "$DIR"

exec 9>"$DIR/backup.lock"

flock -n 9 || {
    echo "Another backup is running"
    exit 1
}

FREE_KB=$(df -Pk "$DIR" | awk 'NR==2 {print $4}')

if (( FREE_KB < 5242880 )); then
    echo "ALERT: Insufficient disk space for backup"
    exit 1
fi

PARTIAL=$(mktemp "$DIR/backup.XXXXXX.partial")
trap 'rm -f -- "$PARTIAL"' EXIT

echo "Backup started: $(date -Is)"

mysqldump --login-path=vendra_backup \
    --single-transaction \
    --quick \
    --source-data=2 \
    --set-gtid-purged=OFF \
    --no-tablespaces \
    --databases shopdb_full |
    gzip -1 > "$PARTIAL"

gzip -t "$PARTIAL"

mv -f "$PARTIAL" "$DIR/latest.sql.gz"

echo "BACKUP SUCCESSFUL: $(date -Is)"

ls -lh "$DIR/latest.sql.gz"
