#!/usr/bin/env bash
# Encrypted backups of the JantaHR database (and, with `files`, the Storage bucket) to Cloudflare R2.
#
#   scripts/backup/backup.sh db      pg_dump (custom format) -> check it -> age-encrypt -> upload -> prune old copies
#   scripts/backup/backup.sh files   copy the Storage bucket -> tar -> age-encrypt -> upload -> prune old copies
#   scripts/backup/backup.sh newest db/|files/   print how many hours old the newest copy under that prefix is
#                                    (9999 when there is none); used by the workflow to retry and to raise an alert
#
# Run nightly by .github/workflows/backup.yml. See docs/backup-restore.md for setup and restore.
#
# Environment (db):
#   BACKUP_DATABASE_URL     Postgres URL to dump. On Supabase: the Session pooler string (port 5432), no ?pgbouncer
#   BACKUP_AGE_PUBLIC_KEY   one or more age recipients (age1...), separated by spaces or new lines
#   DUMP_SCHEMAS            schemas to dump (default "public auth": app data plus Supabase Auth logins)
#   REQUIRED_TABLES         schema.table entries that must be in the dump with at least one row
#                           (default "public.Company public.Employee public.User", plus auth.users when auth is dumped)
#   MIN_DUMP_BYTES          smallest acceptable dump (default 20000)
#   MIN_TABLE_DATA          smallest acceptable number of tables with data entries (default 40)
# Environment (files):
#   SUPABASE_S3_ENDPOINT    https://<ref>.storage.supabase.co/storage/v1/s3
#   SUPABASE_S3_REGION      e.g. ap-south-1
#   SUPABASE_S3_ACCESS_KEY_ID / SUPABASE_S3_SECRET_ACCESS_KEY
#   STORAGE_BUCKET          default jantahr
#   MIN_FILES               fewest files the bucket copy may hold (default 1)
# Environment (upload; set BACKUP_SKIP_UPLOAD=1 to only write OUT_DIR, for local tests):
#   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
#   R2_JURISDICTION         empty for a normal bucket, or eu / us when the bucket was created in a jurisdiction
#   KEEP_DAYS               delete copies older than this (default 30 for db, 35 for files)
#   KEEP_MIN                but always keep at least this many newest copies (default 7 for db, 2 for files)
#   OUT_DIR                 where the encrypted file is written (default a temp directory)
#
# The repository is public, so this script prints sizes and pass/fail lines only: no URLs, no file names, no row data.
set -euo pipefail
umask 077

mode="${1:-}"
case "$mode" in db|files|newest) ;; *) echo "usage: $0 db|files|newest <prefix>" >&2; exit 2 ;; esac

fail() { echo "::error::$*" >&2; echo "BACKUP FAILED: $*" >&2; exit 1; }
need() { for v in "$@"; do [ -n "${!v:-}" ] || fail "secret or variable $v is not set"; done; }
human() { numfmt --to=iec-i --suffix=B "$1" 2>/dev/null || echo "$1 bytes"; }
fsize() { stat -c %s "$1" 2>/dev/null || stat -f %z "$1"; }

if [ "$mode" = newest ]; then BACKUP_AGE_PUBLIC_KEY="${BACKUP_AGE_PUBLIC_KEY:-age1unused}"; fi
need BACKUP_AGE_PUBLIC_KEY
recipients=()
for r in $BACKUP_AGE_PUBLIC_KEY; do
  case "$r" in age1*) recipients+=(-r "$r") ;; *) fail "BACKUP_AGE_PUBLIC_KEY holds something that is not an age public key (age1...)" ;; esac
done
[ ${#recipients[@]} -gt 0 ] || fail "BACKUP_AGE_PUBLIC_KEY is empty"

upload=1
if [ "${BACKUP_SKIP_UPLOAD:-}" = 1 ]; then upload=0; else need R2_ACCOUNT_ID R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY R2_BUCKET; fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
out_dir="${OUT_DIR:-$work/out}"
mkdir -p "$out_dir"
stamp="$(date -u +%Y-%m-%dT%H%MZ)"

# --- upload helpers (S3 API on R2) --------------------------------------------------------------------------------
r2() {
  local host="${R2_ACCOUNT_ID}.r2.cloudflarestorage.com"
  if [ -n "${R2_JURISDICTION:-}" ]; then host="${R2_ACCOUNT_ID}.${R2_JURISDICTION}.r2.cloudflarestorage.com"; fi
  AWS_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY" AWS_DEFAULT_REGION=auto \
    AWS_REQUEST_CHECKSUM_CALCULATION=when_required AWS_RESPONSE_CHECKSUM_VALIDATION=when_required \
    aws --endpoint-url "https://$host" "$@"
}

put_and_prune() { # $1 local file, $2 prefix (db/ or files/), $3 keep days, $4 keep min
  local file="$1" prefix="$2" days="$3" keep="$4" key size remote
  key="${prefix}$(basename "$file")"
  size="$(fsize "$file")"
  r2 s3 cp "$file" "s3://$R2_BUCKET/$key" --only-show-errors --no-progress || fail "upload to R2 failed"
  remote="$(r2 s3api head-object --bucket "$R2_BUCKET" --key "$key" --query ContentLength --output text)" \
    || fail "cannot read back the uploaded object"
  [ "$remote" = "$size" ] || fail "uploaded size $remote does not match local size $size"
  echo "Uploaded $key ($(human "$size")), size checked"

  # Prune only after today's copy is safely up, and never below KEEP_MIN copies.
  local cutoff list total old=0
  cutoff="$(date -u -d "-${days} days" +%Y-%m-%dT%H:%M:%S)"
  list="$(r2 s3api list-objects-v2 --bucket "$R2_BUCKET" --prefix "$prefix" --output json \
    | jq -r '[.Contents // [] | .[] | {k: .Key, t: .LastModified}] | sort_by(.t) | reverse | .[] | "\(.t) \(.k)"')" \
    || fail "cannot list $prefix in the bucket"
  total="$(printf '%s\n' "$list" | grep -c . || true)"
  while read -r t k; do
    [ -n "${k:-}" ] || continue
    if [[ "$t" < "$cutoff" ]]; then r2 s3 rm "s3://$R2_BUCKET/$k" --only-show-errors; old=$((old + 1)); fi
  done < <(printf '%s\n' "$list" | tail -n +"$((keep + 1))")
  echo "Copies under $prefix: $((total - old)) kept, $old older than $days days removed"
}

# --- age of the newest copy --------------------------------------------------------------------------------------
if [ "$mode" = newest ]; then
  prefix="${2:-db/}"
  [ $upload = 1 ] || fail "newest needs the R2 secrets"
  latest="$(r2 s3api list-objects-v2 --bucket "$R2_BUCKET" --prefix "$prefix" --output json \
    | jq -r '[.Contents // [] | .[] | .LastModified] | sort | last // empty')" || fail "cannot list $prefix in the bucket"
  if [ -z "$latest" ]; then echo 9999; exit 0; fi
  echo $(( ($(date -u +%s) - $(date -u -d "$latest" +%s)) / 3600 ))
  exit 0
fi

# --- database --------------------------------------------------------------------------------------------------
if [ "$mode" = db ]; then
  need BACKUP_DATABASE_URL
  schemas="${DUMP_SCHEMAS:-public auth}"
  required="${REQUIRED_TABLES:-public.Company public.Employee public.User}"
  if [ -z "${REQUIRED_TABLES:-}" ] && [[ " $schemas " == *" auth "* ]]; then required="$required auth.users"; fi

  server_num="$(psql "$BACKUP_DATABASE_URL" -XAtqc 'show server_version_num')" || fail "cannot connect to the database"
  server_major=$((server_num / 10000))
  client_major="$(pg_dump --version | sed -E 's/^[^0-9]*([0-9]+).*/\1/')"
  echo "Postgres server $server_major, pg_dump $client_major"
  [ "$client_major" -ge "$server_major" ] || fail "pg_dump $client_major is older than the server ($server_major)"

  dump="$work/jantahr-$stamp.dump"
  schema_args=()
  for s in $schemas; do schema_args+=(--schema="$s"); done
  # custom format (compressed, restorable table by table); owners and grants are Supabase roles, so leave them out
  pg_dump "$BACKUP_DATABASE_URL" --format=custom --no-owner --no-privileges "${schema_args[@]}" --file="$dump" \
    || fail "pg_dump failed"

  size="$(fsize "$dump")"
  echo "Dump: $(human "$size") (schemas: $schemas)"
  [ "$size" -ge "${MIN_DUMP_BYTES:-20000}" ] || fail "dump is only $size bytes: smaller than MIN_DUMP_BYTES"

  toc="$work/toc"
  pg_restore --list "$dump" > "$toc" || fail "pg_restore cannot read the dump"
  tables="$(grep -c ' TABLE DATA ' "$toc" || true)"
  echo "Tables with data entries: $tables"
  [ "$tables" -ge "${MIN_TABLE_DATA:-40}" ] || fail "only $tables tables in the dump: fewer than MIN_TABLE_DATA"
  for t in $required; do
    s="${t%%.*}"; n="${t#*.}"
    grep -Eq " TABLE DATA $s $n( |\$)" "$toc" || fail "table $t is missing from the dump"
    rows="$(pg_restore --data-only --schema="$s" --table="$n" --file=- "$dump" \
      | awk '/^COPY /{on=1; next} /^\\\.$/{on=0} on{c++} END{print c+0}')"
    [ "$rows" -ge 1 ] || fail "table $t is empty in the dump"
  done
  echo "Required tables present and not empty: $required"

  enc="$out_dir/jantahr-$stamp.dump.age"
  age "${recipients[@]}" -o "$enc" "$dump" || fail "age encryption failed"
  rm -f "$dump"
  echo "Encrypted: $(human "$(fsize "$enc")")"
  if [ $upload = 1 ]; then put_and_prune "$enc" db/ "${KEEP_DAYS:-30}" "${KEEP_MIN:-7}"
  else echo "Upload skipped (BACKUP_SKIP_UPLOAD=1); file at $enc"; fi
fi

# --- storage files ---------------------------------------------------------------------------------------------
if [ "$mode" = files ]; then
  need SUPABASE_S3_ENDPOINT SUPABASE_S3_REGION SUPABASE_S3_ACCESS_KEY_ID SUPABASE_S3_SECRET_ACCESS_KEY
  bucket="${STORAGE_BUCKET:-jantahr}"
  src="$work/files"
  mkdir -p "$src"
  AWS_ACCESS_KEY_ID="$SUPABASE_S3_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$SUPABASE_S3_SECRET_ACCESS_KEY" \
    AWS_DEFAULT_REGION="$SUPABASE_S3_REGION" \
    AWS_REQUEST_CHECKSUM_CALCULATION=when_required AWS_RESPONSE_CHECKSUM_VALIDATION=when_required \
    aws --endpoint-url "$SUPABASE_S3_ENDPOINT" s3 sync "s3://$bucket" "$src" --only-show-errors --no-progress \
    || fail "copying the Storage bucket failed"
  count="$(find "$src" -type f | wc -l | tr -d ' ')"
  bytes="$(du -sk "$src" | cut -f1)"
  echo "Storage copy: $count files, $(human "$((bytes * 1024))")"
  [ "$count" -ge "${MIN_FILES:-1}" ] || fail "only $count files copied: fewer than MIN_FILES"

  enc="$out_dir/jantahr-files-$stamp.tar.age"
  tar -C "$src" -cf - . | age "${recipients[@]}" -o "$enc" || fail "tar or age encryption failed"
  echo "Encrypted archive: $(human "$(fsize "$enc")")"
  if [ $upload = 1 ]; then put_and_prune "$enc" files/ "${KEEP_DAYS:-35}" "${KEEP_MIN:-2}"
  else echo "Upload skipped (BACKUP_SKIP_UPLOAD=1); file at $enc"; fi
fi
echo "Backup ($mode) done"
