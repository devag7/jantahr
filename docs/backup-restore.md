# Backups and restore

The Supabase project stays on the Free plan, which keeps no backups you can restore. A GitHub Actions job,
[`.github/workflows/backup.yml`](../.github/workflows/backup.yml), makes our own backups and stores them in a private
Cloudflare R2 bucket:

| What | When | R2 key | Kept |
| --- | --- | --- | --- |
| Database: `pg_dump` custom format of the `public` (app data) and `auth` (Supabase logins) schemas | every night, 21:07 UTC = 02:37 IST | `db/jantahr-<UTC time>.dump.age` | 30 days, never fewer than 7 copies |
| Storage bucket `jantahr` (payslips, receipts, documents) as one tar archive | Sundays IST, or on demand | `files/jantahr-files-<UTC time>.tar.age` | 35 days, never fewer than 2 copies |

Every file is encrypted with [age](https://age-encryption.org) **before** it leaves the runner. GitHub and Cloudflare
only hold the public key; the private key stays offline with the owner. Old copies are deleted by the job itself, and
only after that night's upload has succeeded and been read back, so a broken job never empties the bucket.

The job fails (red run, and GitHub emails the person who last changed the workflow's schedule) when it cannot connect,
when the dump is smaller than 20 KB, has fewer than 40 tables with data, or is missing rows in `Company`, `Employee`,
`User` or `auth.users`, when the Storage copy is empty, or when the uploaded size does not match.

The logic is in [`scripts/backup/backup.sh`](../scripts/backup/backup.sh); restore is
[`scripts/backup/restore.sh`](../scripts/backup/restore.sh). The repository is public, so the job log shows only sizes,
counts and pass/fail lines.

## Where the backups live (read this before choosing the bucket location)

R2 cannot be pinned to India. Cloudflare's [data location](https://developers.cloudflare.com/r2/reference/data-location/)
page offers:

- **Jurisdictions** (a guarantee that data is stored and processed inside them): `eu`, `us`, `fedramp` only.
- **Location hints** (best effort, not a guarantee): `wnam`, `enam`, `weur`, `eeur`, `apac` (Asia-Pacific), `oc`.
  Cloudflare's [Snowflake-region table](https://developers.cloudflare.com/r2/reference/partners/snowflake-regions/)
  maps AWS Mumbai (`ap-south-1`) to `apac`.

So with the `apac` hint the backups will most likely sit in an Asia-Pacific data centre, but not necessarily in India,
and Cloudflare does not promise either. The data is age-encrypted with a key only the owner holds. Whether the site's
"Data hosted in India" line and the privacy notice need a sentence about encrypted backups held outside India is the
owner's call; this change does not edit that copy.

Cost: Cloudflare asks you to turn R2 on (add a payment method) before it lets you create R2 tokens. These backups
are a few MB a night, far inside R2's monthly free allowance (see [R2 pricing](https://developers.cloudflare.com/r2/pricing/));
R2 charges no egress fee.

## Owner setup checklist

Do these in order. Nothing here needs to be shared with anyone; type every secret straight into GitHub.

### 1. Make the encryption key (on your Mac)

```bash
mkdir -p ~/Private/jantahr-backup && age-keygen -o ~/Private/jantahr-backup/age-key.txt
```

It prints `Public key: age1...`. (Already done for you: the public key is saved as the GitHub secret in step 6.)

- `~/Private/jantahr-backup/age-key.txt` is the **private key**. Keep it there and make **one offline copy** (a USB stick
  or a printed copy in a safe place). If it is lost, every backup is unreadable; nobody can recover it.
- Never put the private key in GitHub, Cloudflare, Supabase, the repo or a chat.
- (Optional) a second key held by someone you trust: add its public key on a new line in the same secret; either key
  can then decrypt.

### 2. Create the R2 bucket (Cloudflare dashboard)

1. Cloudflare dashboard → **R2 Object Storage** (turn R2 on first if asked) → **Create bucket**.
2. Name: `jantahr-backups`.
3. Location: **Provide a location hint** → **Asia-Pacific (APAC)**. Do not pick a jurisdiction (none is in India; if you
   ever do pick one, also add the repository *variable* `R2_JURISDICTION` with its name, e.g. `eu`).
4. Default storage class: **Standard**. Create.
5. In the bucket's **Settings**: leave **Public access** off (no r2.dev URL, no custom domain). Note the bucket location
   shown under Bucket details.
6. No lifecycle rule is needed; the job prunes old copies itself.

### 3. Create an R2 API token for this one bucket

1. **R2 Object Storage** → under **Account Details**, **Manage** next to **API Tokens** → **Create Account API token**.
2. Permissions: **Object Read & Write**.
3. Specify bucket(s): **Apply to specific buckets only** → `jantahr-backups`
   ([Cloudflare's steps](https://developers.cloudflare.com/r2/api/tokens/)).
4. TTL: forever (or a date you will remember to rotate). Create.
5. Copy the **Access Key ID** and **Secret Access Key** (shown once) and your **Account ID** (on the R2 overview page).

### 4. A read-only database login for the backup (on your Mac)

The backup does not use the main `postgres` password (the live site runs on it, and Vercel keeps it hidden). Instead:

```bash
scripts/backup/make-backup-role.sh
```

It asks for the **Session pooler** string from Supabase → **Connect** (the one with `[YOUR-PASSWORD]` in it; no
password needed), makes a random password on your Mac and puts the SQL on your clipboard. Paste it into Supabase →
**SQL Editor** → Run. The SQL creates a `jantahr_backup` login that can only read, and that can read past row-level
security. Then press Enter in the terminal. The script tests the login and saves `BACKUP_DATABASE_URL` as a GitHub
secret. It never shows the password, and it clears the clipboard afterwards. GitHub runners only speak IPv4 and the
direct host is IPv6-only, so this uses the Session pooler (port 5432). If Supabase does not let the login read the
`auth` schema, the script sets the repository variable `BACKUP_DUMP_SCHEMAS=public` and backups cover app data only.
Run it again any time to rotate the password.

### 5. Supabase Storage S3 keys (for the weekly files copy)

Project → **Storage** → **S3** (Storage settings) → turn on S3 protocol access if it is off → **New access key**. Note
the **Endpoint** (`https://<ref>.storage.supabase.co/storage/v1/s3`), the **Region** (`ap-south-1`), the
**Access key ID** and the **Secret access key**. These keys can read and write every bucket; they live only in GitHub
secrets.

### 6. Add the repository secrets (GitHub)

Repository → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**, one per row:

| Secret | Value |
| --- | --- |
| `BACKUP_DATABASE_URL` | set by the step 4 script |
| `BACKUP_AGE_PUBLIC_KEY` | the `age1...` public key from step 1 |
| `R2_ACCOUNT_ID` | step 3 |
| `R2_ACCESS_KEY_ID` | step 3 |
| `R2_SECRET_ACCESS_KEY` | step 3 |
| `R2_BUCKET` | `jantahr-backups` |
| `SUPABASE_S3_ENDPOINT` | step 5 |
| `SUPABASE_S3_REGION` | step 5 (`ap-south-1`) |
| `SUPABASE_S3_ACCESS_KEY_ID` | step 5 |
| `SUPABASE_S3_SECRET_ACCESS_KEY` | step 5 |

### 7. Merge, then run it once by hand

The **Run workflow** button only appears once the workflow is on `main`. After merging: **Actions** → **Backups to R2**
→ **Run workflow** → tick **Also back up the Storage bucket** → **Run workflow**. It takes about 2 minutes. The log
should end each part with `Backup (db) done` / `Backup (files) done` and show the dump and archive sizes; the files
appear in the bucket under `db/` and `files/`.

### 8. Prove one real restore

Do step "Restore the database" below once with that first backup, into a scratch database on your Mac. That is the
test of the `auth` schema and of your key copy.

### Keep in mind

- **The job checks itself**, so nobody has to watch the Actions tab:
  - **Retry:** GitHub sometimes skips or drops a scheduled run (the first night after this job was added never ran).
    A second run at 08:37 IST backs up again only when the newest database copy in R2 is more than 20 hours old.
  - **Alert:** every run ends by checking that R2 holds a database copy from the last 30 hours. If it doesn't, the job
    fails and opens a **"Backup missing"** issue, or comments on the open one. The next good run closes the issue
    itself. GitHub notifies you of new issues in your own repository, so this is the alert to rely on.
  - **Staying on:** GitHub turns off scheduled workflows in a public repository after 60 days with no repository activity
    ([GitHub docs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)).
    On the 1st and 15th the job re-enables itself through the API, which restarts that clock.
- Failure emails go to whoever last changed the cron line in the workflow, or, after a re-enable, whoever re-enabled it.
  Since the job re-enables itself, that can be GitHub's bot, so treat the "Backup missing" issue as the alert rather
  than the email
  ([GitHub docs](https://docs.github.com/en/actions/concepts/workflows-and-actions/notifications-for-workflow-runs)).
  The merge of this change makes that the owner, as long as the owner merges it.
- Actions minutes: standard GitHub-hosted runners are free for public repositories. The job is one short Ubuntu run a
  night (no matrix).

## Restore the database

You need: the private key file, `age` and Postgres client tools (`brew install age postgresql@17`; the client must be
the same major version as the server or newer), and the backup file.

1. **Download** a backup: Cloudflare dashboard → R2 → `jantahr-backups` → `db/` → pick the file → **Download**. Or, with
   the AWS CLI and the step 3 token:

   ```bash
   aws s3 ls s3://jantahr-backups/db/ --endpoint-url https://<ACCOUNT_ID>.r2.cloudflarestorage.com --region auto
   ```

   ```bash
   aws s3 cp s3://jantahr-backups/db/<file>.dump.age . --endpoint-url https://<ACCOUNT_ID>.r2.cloudflarestorage.com --region auto
   ```

2. **Make an empty scratch database** on your Mac (never restore over a live database):

   ```bash
   createdb -h localhost -p 5441 jantahr_restore
   ```

3. **Decrypt and restore**:

   ```bash
   scripts/backup/restore.sh <file>.dump.age ~/Private/jantahr-backup/age-key.txt postgresql://localhost:5441/jantahr_restore
   ```

   It refuses a database that is not on this machine or that already has tables, decrypts to a temporary file that is
   deleted afterwards, runs `pg_restore --no-owner --no-privileges`, and prints every table's row count.
   With `RESTORE_SCHEMAS=public` it restores app data only; the `auth` schema expects Supabase's roles and extensions,
   so a few errors for Supabase-only objects are normal in a plain Postgres.

4. Look at the data (`psql postgresql://localhost:5441/jantahr_restore`), then `dropdb -h localhost -p 5441 jantahr_restore`.

### Recovering production (only if the Supabase project is lost)

An outline, not yet rehearsed: try it on a spare Supabase project before you ever need it.

1. Create a new Supabase project in Mumbai.
2. Restore the app schema and data with the script above against the new project's Session pooler URL, setting
   `ALLOW_REMOTE_RESTORE=yes`, into the empty new project; restore `public` first (`RESTORE_SCHEMAS=public`).
   For `auth`, follow Supabase's [backup and restore guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore):
   the new project already has its own `auth` tables, so only their rows (users, identities) should be copied, and
   the guide's steps decide how.
3. Upload the Storage files (below) to the new project's `jantahr` bucket.
4. Point the Vercel env vars (`DATABASE_URL`, `DIRECT_URL`, `SUPABASE_*`) at the new project and redeploy.

## Restore the Storage files

```bash
age --decrypt -i ~/Private/jantahr-backup/age-key.txt -o files.tar jantahr-files-<time>.tar.age
```

```bash
mkdir files && tar -C files -xf files.tar
```

The folder holds the bucket's objects at their original paths; `aws s3 sync files s3://jantahr` with the Supabase S3
endpoint puts them back.

## What was tested

`.github/workflows/backup-smoke.yml` runs on every pull request that touches these files: on a GitHub runner it uses
the same tool-install script as the nightly job, a throwaway Postgres 17 with a Supabase-like `auth` schema, a
throwaway age key and a fake AWS CLI. It checks the default `public auth` dump and its checks, the upload and the prune
rules (newest copies kept, only copies past the age limit deleted), the Storage copy and its decrypted contents, and a
full restore with every table's row count compared.

On 2026-12-04, against the local dev database (Postgres 17, no production data): `backup.sh db` made a 366 KB dump
(77 tables with data), encrypted it, and `restore.sh` decrypted and restored it into a new database with every one of
the 77 tables' row counts equal to the source (3,584 rows). `backup.sh` also failed, as it should, on an empty
database, on a database with tables but no rows, on a key that is not an age key, and with the R2 secrets missing;
`restore.sh` refused a non-empty target and failed with the wrong key. Never tested against the real services: R2 itself and
Supabase Storage's S3 endpoint (the owner's first run, step 7, covers both), the real Supabase `auth` schema (the first
restore, step 8), and a real deletion of an old copy, which first happens about 30 days after the first run.
