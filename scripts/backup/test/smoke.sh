#!/usr/bin/env bash
# End-to-end check of scripts/backup on a GitHub Ubuntu runner, run by .github/workflows/backup-smoke.yml.
# Uses a throwaway Postgres (service container at $BACKUP_DATABASE_URL, superuser), a throwaway age key and a fake
# AWS CLI (fake-aws) instead of R2 and Supabase Storage. Never point it at a real database.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
backup="$here/../backup.sh"; restore="$here/../restore.sh"
case "$BACKUP_DATABASE_URL" in *localhost*|*127.0.0.1*) ;; *) echo "smoke.sh only runs against a local test database" >&2; exit 1 ;; esac
ok() { echo "ok: $*"; }
die() { echo "FAIL: $*" >&2; exit 1; }

t="$(mktemp -d)"
export FAKE_S3="$t/s3"
mkdir -p "$t/bin" "$FAKE_S3"
cp "$here/fake-aws" "$t/bin/aws"; chmod +x "$t/bin/aws"
export PATH="$t/bin:$PATH"

# --- a small database shaped like production: public app tables plus a Supabase-like auth schema ---------------
psql "$BACKUP_DATABASE_URL" -Xq -v ON_ERROR_STOP=1 <<'SQL'
create table "Company" (id text primary key, name text not null);
create table "User" (id text primary key, email text not null);
create table "Employee" (id text primary key, "companyId" text references "Company"(id), name text);
create table "SalarySlip" (id text primary key, "employeeId" text references "Employee"(id), net numeric);
insert into "Company" values ('c1', 'Test Co');
insert into "User" select 'u' || g, 'u' || g || '@example.test' from generate_series(1, 25) g;
insert into "Employee" select 'e' || g, 'c1', 'Employee ' || g from generate_series(1, 25) g;
insert into "SalarySlip" select 's' || g, 'e' || (1 + g % 25), 1000 + g from generate_series(1, 500) g;
create schema auth;
create table auth.users (id uuid primary key, email text);
create table auth.identities (id uuid primary key, user_id uuid references auth.users(id));
insert into auth.users select gen_random_uuid(), 'u' || g || '@example.test' from generate_series(1, 25) g;
insert into auth.identities select gen_random_uuid(), id from auth.users;
SQL
ok "seeded test database"

age-keygen -o "$t/key.txt" 2> "$t/pub.txt"
BACKUP_AGE_PUBLIC_KEY="$(grep -o 'age1[0-9a-z]*' "$t/pub.txt")"
export BACKUP_AGE_PUBLIC_KEY
export R2_ACCOUNT_ID=test R2_ACCESS_KEY_ID=test R2_SECRET_ACCESS_KEY=test R2_BUCKET=backups
export MIN_DUMP_BYTES=1 MIN_TABLE_DATA=4

# --- old copies already in the bucket (mtime = LastModified) -------------------------------------------------
old() { local f="$FAKE_S3/backups/$1"; mkdir -p "$(dirname "$f")"; echo old > "$f"; touch -d "-$2 days" "$f"; }
for d in 1 2 3 5 10 20 29 31 35 40 45 50; do old "db/jantahr-old-$(printf %02d "$d")d.dump.age" "$d"; done
for d in 40 50 60; do old "files/jantahr-files-old-${d}d.tar.age" "$d"; done

# --- database backup with the default schemas (public auth) ----------------------------------------------------
bash "$backup" db | tee "$t/db.log"
grep -q 'Required tables present and not empty: public.Company public.Employee public.User auth.users' "$t/db.log" \
  || die "auth.users was not among the checked tables"
# newest 7 kept (today + 1,2,3,5,10,20 days); of the rest only those older than 30 days removed (29 stays)
expect_rm="$(printf 'db/jantahr-old-%02dd.dump.age\n' 31 35 40 45 50)"
[ "$(sort "$FAKE_S3/rm.log")" = "$expect_rm" ] || { cat "$FAKE_S3/rm.log"; die "db prune removed the wrong copies"; }
[ "$(find "$FAKE_S3/backups/db" -type f | wc -l)" = 8 ] || die "db/ should hold 8 copies after pruning"
ok "db upload + prune: 5 removed, 8 kept (newest 7 plus one 29 days old)"
hours="$(bash "$here/../backup.sh" newest db/)"
[ "$hours" -le 1 ] || die "newest db copy reported as $hours hours old, expected 0 or 1"
none="$(bash "$here/../backup.sh" newest nothing-here/)"
[ "$none" = 9999 ] || die "an empty prefix should report 9999, got $none"
ok "newest: today's copy is 0-1 hours old, an empty prefix reports 9999"

# --- Storage files backup ----------------------------------------------------------------------------------------
mkdir -p "$FAKE_S3/jantahr/payslips/c1" "$FAKE_S3/jantahr/receipts"
head -c 4096 /dev/urandom > "$FAKE_S3/jantahr/payslips/c1/slip-1.pdf"
echo receipt > "$FAKE_S3/jantahr/receipts/r1.jpg"
: > "$FAKE_S3/rm.log"
SUPABASE_S3_ENDPOINT=http://fake SUPABASE_S3_REGION=ap-south-1 SUPABASE_S3_ACCESS_KEY_ID=x SUPABASE_S3_SECRET_ACCESS_KEY=x \
  bash "$backup" files
[ "$(sort "$FAKE_S3/rm.log")" = "$(printf 'files/jantahr-files-old-%sd.tar.age\n' 50 60)" ] || die "files prune removed the wrong copies"
archive="$(find "$FAKE_S3/backups/files" -name 'jantahr-files-2*.tar.age')"
mkdir "$t/files-out"
age --decrypt -i "$t/key.txt" "$archive" | tar -C "$t/files-out" -xf -
diff -r "$FAKE_S3/jantahr" "$t/files-out" || die "restored files differ from the bucket"
ok "files upload + prune + decrypt: archive matches the bucket, 2 old copies removed, 2 kept"

# --- restore the new dump into a new database and compare every table ---------------------------------------------
dump="$(find "$FAKE_S3/backups/db" -name 'jantahr-2*.dump.age')"
psql "$BACKUP_DATABASE_URL" -XAtqc 'create database restored'
target="${BACKUP_DATABASE_URL%/*}/restored"
bash "$restore" "$dump" "$t/key.txt" "$target"
q="select n.nspname || '.' || c.relname || ' ' || (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text
   from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and n.nspname in ('public', 'auth') order by 1"
diff <(psql "$BACKUP_DATABASE_URL" -XAtqc "$q") <(psql "$target" -XAtqc "$q") || die "restored row counts differ"
ok "restore: every table in public and auth has the same row count"

# --- the restore refuses a non-empty target ---------------------------------------------------------------------
if bash "$restore" "$dump" "$t/key.txt" "$target" 2> "$t/refuse.err"; then die "restore into a non-empty database was allowed"; fi
grep -q Refusing "$t/refuse.err" || die "restore failed for another reason"
ok "restore refuses a non-empty target"
echo "SMOKE PASSED"
