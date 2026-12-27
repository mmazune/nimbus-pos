#!/bin/sh
# Nimbus POS database backup and restore (T15 phase 3). Runs inside a postgres:16 image; the
# connection comes from PGHOST/PGUSER/PGPASSWORD/PGDATABASE in the environment, never a file.
#
#   nimbus-backup once                 one dump now → /backups/nimbus-<UTC stamp>.dump
#   nimbus-backup loop                 one dump a day at $BACKUP_AT_UTC (default 20:30 UTC =
#                                      23:30 Kampala), keeping $BACKUP_KEEP_DAYS days (default 14)
#   nimbus-backup restore <file> <db>  restore a dump into an EMPTY database <db> (refuses a
#                                      database that already has tables), then prints row counts
#   nimbus-backup counts [db]          exact row counts per table, for comparing two databases
set -eu
DIR="${BACKUP_DIR:-/backups}"
KEEP="${BACKUP_KEEP_DAYS:-14}"

dump_once() {
  mkdir -p "$DIR"
  stamp="$(date -u +%Y%m%dT%H%M%SZ)"
  out="$DIR/nimbus-$stamp.dump"
  # custom format: compressed, restorable table by table; written to a temp name first so a
  # half-written file is never taken for a backup
  pg_dump --format=custom --no-owner --no-privileges --file="$out.partial" "${PGDATABASE}"
  mv "$out.partial" "$out"
  pg_restore --list "$out" > /dev/null   # the file reads back, or this backup failed
  echo "backup: $out ($(wc -c < "$out") bytes)"
  find "$DIR" -name 'nimbus-*.dump' -type f -mtime +"$KEEP" -print -delete || true
}

counts() {
  db="${1:-$PGDATABASE}"
  # exact counts (not the planner's estimates), ordered, one "table count" per line
  psql -d "$db" -At -v ON_ERROR_STOP=1 -c "
    SELECT format('SELECT %L AS t, count(*) AS n FROM %I.%I', c.relname, n.nspname, c.relname)
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'r' AND n.nspname = 'public' ORDER BY c.relname" \
  | while read -r q; do psql -d "$db" -At -F ' ' -v ON_ERROR_STOP=1 -c "$q"; done
}

restore() {
  file="$1"; db="$2"
  [ -f "$file" ] || { echo "restore: no such file $file" >&2; exit 66; }
  tables="$(psql -d "$db" -At -c "SELECT count(*) FROM pg_tables WHERE schemaname='public'")"
  if [ "$tables" != "0" ]; then
    echo "restore: $db is not empty ($tables tables); restore only into an empty database" >&2
    exit 65
  fi
  pg_restore --no-owner --no-privileges --exit-on-error --dbname="$db" "$file"
  echo "restore: $file → $db"
  counts "$db"
}

case "${1:-once}" in
  once) dump_once ;;
  loop)
    at="${BACKUP_AT_UTC:-20:30}"
    echo "backup: daily at $at UTC, keeping $KEEP days, into $DIR"
    while :; do
      now="$(date -u +%s)"
      today="$(date -u +%Y-%m-%d)"
      next="$(date -u -d "$today $at" +%s 2>/dev/null || date -u -D '%Y-%m-%d %H:%M' -d "$today $at" +%s)"
      [ "$next" -le "$now" ] && next=$((next + 86400))
      sleep $((next - now))
      dump_once || echo "backup: FAILED at $(date -u +%FT%TZ)" >&2
    done
    ;;
  restore) restore "${2:?file}" "${3:?empty database name}" ;;
  counts) counts "${2:-}" ;;
  *) echo "usage: nimbus-backup once|loop|restore <file> <db>|counts [db]" >&2; exit 64 ;;
esac
