#!/usr/bin/env bash
# One-time setup on the owner's Mac: a read-only Postgres login for the nightly backup, so the backup never uses (or
# needs) the main `postgres` password that the live site runs on.
#
#   scripts/backup/make-backup-role.sh
#
# 1. Asks for the Session pooler string from Supabase → Connect (the one with [YOUR-PASSWORD]; no password needed).
# 2. Generates a random password locally and copies the SQL that creates the `jantahr_backup` login to the clipboard.
#    You paste it into Supabase → SQL Editor and press Run.
# 3. Tests the new login (read-only checks), saves it as the GitHub secret BACKUP_DATABASE_URL, clears the clipboard.
# The password is never printed. Run it again to rotate the password (the SQL then only changes it).
set -euo pipefail
umask 077
command -v psql > /dev/null || { echo "Needs psql: brew install postgresql@17" >&2; exit 1; }
command -v gh > /dev/null || { echo "Needs the GitHub CLI: brew install gh" >&2; exit 1; }
repo="${BACKUP_REPO:-devag7/jantahr}"
role=jantahr_backup

echo "Supabase → your project → Connect → Session pooler. Paste that string (with [YOUR-PASSWORD] in it) and press Enter:"
read -r template
re='^postgres(ql)?://postgres\.([a-z0-9]+):[^@]*@([^:/]+):5432/([a-z0-9_]+)'
[[ "$template" =~ $re ]] || { echo "That is not a Session pooler string (postgresql://postgres.<ref>:...@...pooler.supabase.com:5432/postgres)" >&2; exit 1; }
ref="${BASH_REMATCH[2]}"; host="${BASH_REMATCH[3]}"; db="${BASH_REMATCH[4]}"
case "$host" in *pooler.supabase.com) ;; *) echo "Host $host is not the Supabase pooler" >&2; exit 1 ;; esac

pw="$(openssl rand -hex 24)"   # hex: nothing to escape in a URL or in SQL
url="postgresql://$role.$ref:$pw@$host:5432/$db?sslmode=require"

pbcopy <<SQL
-- Read-only login for the nightly backup (scripts/backup). Safe to run again: it then only sets the new password.
do \$\$ begin
  if exists (select from pg_roles where rolname = '$role') then
    execute format('alter role %I with login password %L', '$role', '$pw');
  else
    execute format('create role %I with login bypassrls password %L', '$role', '$pw');
  end if;
end \$\$;
alter role $role set default_transaction_read_only = on;
grant usage on schema public to $role;
grant select on all tables in schema public to $role;
grant select on all sequences in schema public to $role;
alter default privileges for role postgres in schema public grant select on tables to $role;
alter default privileges for role postgres in schema public grant select on sequences to $role;
-- Supabase Auth (logins). If Supabase does not allow this, the backup falls back to the public schema only.
do \$\$ begin
  grant usage on schema auth to $role;
  grant select on all tables in schema auth to $role;
  grant select on all sequences in schema auth to $role;
  raise notice 'auth schema: granted';
exception when others then
  raise notice 'auth schema: NOT granted (%). Backups will cover the public schema only.', sqlerrm;
end \$\$;
select 'done: ' || '$role' as result;
SQL
unset pw
echo
echo "The SQL is on your clipboard. Supabase → SQL Editor → New query → paste → Run."
echo "It should end with 'done: $role'. Then come back here and press Enter."
read -r _

ok=1
psql "$url" -XAtqc "select 1" > /dev/null 2>&1 || { echo "The new login cannot connect yet (wait a minute after running the SQL, then run this again)." >&2; ok=0; }
if [ $ok = 1 ]; then
  echo "Connected as $role."
  if psql "$url" -XAtqc 'select count(*) >= 0 from public."Company"' > /dev/null 2>&1; then echo "Can read app data: yes"; else echo "Can read app data: NO" >&2; ok=0; fi
  if psql "$url" -XAtqc 'select count(*) >= 0 from auth.users' > /dev/null 2>&1; then
    echo "Can read Supabase logins (auth.users): yes"
    gh variable delete BACKUP_DUMP_SCHEMAS -R "$repo" > /dev/null 2>&1 || true
  else
    echo "Can read Supabase logins (auth.users): no. Backups will cover the public schema only."
    gh variable set BACKUP_DUMP_SCHEMAS -R "$repo" --body public
  fi
fi
pbcopy < /dev/null
if [ $ok = 1 ]; then
  printf '%s' "$url" | gh secret set BACKUP_DATABASE_URL -R "$repo"
  echo "Saved GitHub secret BACKUP_DATABASE_URL (the password was not shown). Clipboard cleared."
else
  echo "Nothing saved. Clipboard cleared." >&2
  exit 1
fi
