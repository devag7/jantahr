#!/usr/bin/env bash
# Decrypt a JantaHR database backup and restore it into a SCRATCH Postgres database.
#
#   scripts/backup/restore.sh <backup.dump.age> <age-identity-file> <target-database-url>
#
#   backup.dump.age      a file from the R2 bucket's db/ folder (see docs/backup-restore.md for downloading)
#   age-identity-file    the private key file made by age-keygen (kept offline; never in the repo or in GitHub)
#   target-database-url  an EMPTY database, for example postgresql://localhost:5441/jantahr_restore
#
# Environment:
#   RESTORE_SCHEMAS       restore only these schemas (default: all in the dump, i.e. public and auth). Into a plain
#                         Postgres, "public" restores cleanly; the auth schema expects Supabase's roles and extensions.
#   ALLOW_REMOTE_RESTORE  the script refuses any host other than localhost / 127.0.0.1 / ::1 / a unix socket unless
#                         this is "yes". Restoring over a live database would overwrite it: create a new, empty one.
#   KEEP_PLAINTEXT_DUMP   path to keep the decrypted dump at (default: decrypted to a temp file and deleted)
set -euo pipefail
umask 077

[ $# -eq 3 ] || { sed -n '2,18p' "$0" >&2; exit 2; }
enc="$1"; identity="$2"; target="$3"
[ -f "$enc" ] || { echo "No such backup file: $enc" >&2; exit 2; }
[ -f "$identity" ] || { echo "No such age identity file: $identity" >&2; exit 2; }

# the host psql actually connected to (after reading the URL, PGHOST and service files); a path means a unix socket
host="$(psql "$target" -XAtq -c '\echo :HOST' 2>/dev/null)" || { echo "Cannot connect to the target database" >&2; exit 1; }
case "$host" in
  localhost|127.0.0.1|::1|/*) ;;
  *) [ "${ALLOW_REMOTE_RESTORE:-}" = yes ] || {
       echo "Refusing: target database is not on this machine ($host). Set ALLOW_REMOTE_RESTORE=yes only for a new, empty database." >&2
       exit 1; } ;;
esac
# the schemas being restored must be empty (a new Supabase project has its own auth tables: use RESTORE_SCHEMAS=public)
check_schemas="${RESTORE_SCHEMAS:-public auth}"
existing="$(echo "select count(*) from information_schema.tables where table_schema = any(string_to_array(:'schemas', ','))" \
  | psql "$target" -XAtq -v schemas="${check_schemas// /,}")"
[ "$existing" = 0 ] || { echo "Refusing: the target already has $existing tables in: $check_schemas. Restore into a new, empty database." >&2; exit 1; }

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
dump="${KEEP_PLAINTEXT_DUMP:-$work/backup.dump}"
age --decrypt -i "$identity" -o "$dump" "$enc"
pg_restore --list "$dump" > "$work/toc"
echo "Decrypted: $(grep -c ' TABLE DATA ' "$work/toc") tables with data"
# every new database already has the public schema; skip the dump's CREATE SCHEMA public so it is not an error
grep -v ' SCHEMA - public ' "$work/toc" > "$work/toc.use"

schema_args=()
for s in ${RESTORE_SCHEMAS:-}; do schema_args+=(--schema="$s"); done
set +e
pg_restore --no-owner --no-privileges --use-list="$work/toc.use" ${schema_args[@]+"${schema_args[@]}"} \
  --dbname="$target" "$dump"
status=$?
set -e
if [ $status -ne 0 ]; then
  echo "pg_restore reported errors (exit $status). Into a plain Postgres this is expected for Supabase-only objects in" >&2
  echo "the auth schema; set RESTORE_SCHEMAS=public for an app-data-only restore. Check the messages above." >&2
fi

echo "Row counts in the restored database:"
psql "$target" -XAtq -F ' ' -c "
  select n.nspname || '.' || c.relname, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text::bigint
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where c.relkind = 'r' and n.nspname not in ('pg_catalog', 'information_schema')
  order by 1"
exit $status
