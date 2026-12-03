#!/usr/bin/env bash
# GitHub Actions (Ubuntu) only: install age and the Postgres client whose major version matches the server at
# BACKUP_DATABASE_URL (from the PGDG apt repository), and put that client first on PATH for later steps.
set -euo pipefail
[ -n "${BACKUP_DATABASE_URL:-}" ] || { echo "::error::BACKUP_DATABASE_URL is not set"; exit 1; }

sudo apt-get install -y -qq postgresql-common > /dev/null
sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y > /dev/null
sudo apt-get install -y -qq age postgresql-client > /dev/null
num=$(psql "$BACKUP_DATABASE_URL" -XAtqc 'show server_version_num') \
  || { echo "::error::Cannot connect to the database (check BACKUP_DATABASE_URL: Session pooler, port 5432)"; exit 1; }
major=$((num / 10000))
sudo apt-get install -y -qq "postgresql-client-$major" > /dev/null
echo "/usr/lib/postgresql/$major/bin" >> "${GITHUB_PATH:-/dev/null}"
echo "Server is Postgres $major; using /usr/lib/postgresql/$major/bin/pg_dump"
