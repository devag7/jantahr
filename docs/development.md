# Developing JantaHR

Everything you need to run, test and deploy JantaHR from source. For an overview of the product, start with the
[README](../README.md); for the full feature list with plans, see [jantahr.devshipit.com/features](https://jantahr.devshipit.com/features).

- [Quick start (local)](#quick-start-local)
- [What's implemented](#whats-implemented)
- [Roles](#roles)
- [Testing](#testing)
- [Deployment](#deployment)
- [Repository layout](#repository-layout)

## Quick start (local)

```bash
pnpm install
cp .env.example .env                         # compose variables: set every value (git-ignored)
docker compose up -d postgres                # Postgres on 127.0.0.1:5439 (Redis in the compose file is not used yet)
# Postgres reads POSTGRES_PASSWORD only when it creates an empty volume: an existing postgres-data volume keeps its old
# password (jantahr_dev_2025 before December 2026). Put that in .env, change it with ALTER USER jantahr PASSWORD '...',
# or start fresh with docker compose down -v (deletes the local database).
cp packages/backend/.env.example packages/backend/.env   # then set DATABASE_URL's password to POSTGRES_PASSWORD, JWT_SECRET / ENCRYPTION_KEY and SUPABASE_*
# sign-in is Supabase Auth: point SUPABASE_* at a Supabase project, or run the local test double
GOTRUE_JWT_SECRET=local-gotrue-jwt-secret-0123456789abcdef GOTRUE_SERVICE_KEY=service-local-key pnpm --filter jantahr-backend gotrue:stub &
pnpm --filter jantahr-backend prisma:generate
pnpm db:migrate                               # apply migrations
pnpm db:seed                                  # demo company, 15 employees, 5 months of paid payroll
pnpm dev                                      # API :3002, web :3000  (API docs: http://localhost:3002/docs)
pnpm --filter jantahr-backend doctor          # checks env, database, Supabase Auth, storage; prints the fix for each problem
```

> With the local test double: `SUPABASE_URL=http://localhost:9999 SUPABASE_PUBLISHABLE_KEY=anon-local
> SUPABASE_SECRET_KEY=service-local-key SUPABASE_JWT_SECRET=<GOTRUE_JWT_SECRET>` for the API, and
> `NEXT_PUBLIC_SUPABASE_URL=http://localhost:9999 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=anon-local` for the web app. It keeps
> accounts in memory (or in `GOTRUE_STUB_FILE`) and sends no email; use a real Supabase project for reset links and Google.

> Port 3002 must be free. If a stale dev server is still running from an earlier session, stop it first.

Sign in at http://localhost:3000 (the login page shows one-click demo accounts while `NEXT_PUBLIC_SHOW_DEMO_LOGINS=true`):

| Account | Password | Role |
|---|---|---|
| `admin@jantahr.com` | `Admin@123` | Super admin |
| `hr@jantahr.com` | `Demo@1234` | HR admin |
| `payroll@jantahr.com` | `Demo@1234` | Payroll admin |
| `manager@jantahr.com` | `Demo@1234` | Manager (Engineering) |
| `employee@jantahr.com` | `Demo@1234` | Employee |
| `auditor@jantahr.com` | `Demo@1234` | Read-only auditor |

New company: `/signup` creates a tenant with India defaults (8 leave types + policy, salary components and a
CTC structure, general shift, holiday lists).

## What's implemented

| Area | Highlights |
|---|---|
| **Auth & security** | Supabase Auth is the only identity provider (passwords, sessions and refresh-token rotation, reset and sign-in links, Google, TOTP two-factor); the API verifies every Supabase token (JWKS or HS256) and enforces account status, HR-ended sessions and AAL2 for two-factor users; rate limiting, helmet, audit log of every write, RBAC guards, tenant isolation, AES-256-GCM field encryption for PAN / Aadhaar / bank account, masked views for non-privileged roles |
| **Core HR** | Employees (80+ fields), departments (tree), designations, org chart, directory, documents (verify workflow), CSV import, holiday calendars by state, announcements, policies with versioned acknowledgements |
| **Leave** | Types with sandwich rule, carry-forward, encashment, gender/tenure rules; policies; monthly earned-leave accrual (cron + backfill); half-day; overlap/balance/max-continuous checks; approve/reject/cancel with ledger; comp-off; encashment → payroll; payroll-lock protection |
| **Attendance** | Web/mobile check-in with geo-fence + selfie, biometric push API (per-device key), shifts / rotating rosters, late/early/overtime, regularisation / WFH / on-duty requests, nightly finalisation, manual + CSV entry |
| **Payroll** | Formula-driven structures (safe evaluator), mid-month joiner/leaver & mid-period revision proration, LOP from attendance, PF (EPS/EPF split, ceiling), ESI, state PT, LWF, arrears/bonus/recoveries, loans, TDS with annual projection (old & new regime, tax year 2026-27 under the Income-tax Act 2025 and FY 2025-26; rebate + marginal relief, surcharge, cess, HRA in 8 metros, Rules 2026 allowance exemptions), investment declarations, run → approve → paid workflow with reopen, payslip PDF, Form 16 summary |
| **Statutory & bank** | EPFO ECR file, ESI CSV, PT report, bank advice, salary register, Form 24Q extract, statutory bonus, gratuity in F&F |
| **Lifecycle** | Onboarding checklists (auto-started), resignation → approval → clearances → exit interview → full & final (last salary, encashment, gratuity, notice recovery, loans) → relieving / experience letters |
| **Performance** | Cycles, goals with weightage, self → manager → HR appraisal, calibration, salary revision applied to CTC |
| **Expenses / helpdesk** | Claims with receipts, approval (per-line amounts through the API only), reimbursement through payroll, travel requests, ticketing with comments |
| **Recruitment** | Jobs, public careers page + application form, pipeline board, interviews, offers, one-click hire → employee |
| **Reports & insights** | Admin / manager / employee dashboards, 18 MIS reports, custom report builder (whitelisted, permission-aware), attendance anomaly detection, attrition-risk score (transparent heuristic) |
| **Privacy (DPDP)** | Consent ledger enforced at check-in (selfie/GPS) and the AI assistant, versioned privacy notice, downloadable personal-data export, correction / erasure / grievance / nomination requests with the 90-day response window of the DPDP Rules 2025, breach register with employee notification, retention-aware erasure (partial while statutory records must be kept, full anonymisation afterwards), applicant consent + automatic 12-month anonymisation, nightly housekeeping |
| **Billing (cloud)** | Plans and seat limits enforced server-side (402 `PLAN_REQUIRED` / `SEAT_LIMIT`), trial, read-only fallback when a subscription lapses, Razorpay checkout and idempotent webhook inbox, GST invoice numbering and PDF |
| **Assistant** | Intent-based answers from the user's own data; policy Q&A (LLM if `ANTHROPIC_API_KEY` set, otherwise keyword retrieval) |

## Roles

`SUPER_ADMIN` and `HR_ADMIN` administer everything (only Super Admin can grant admin roles) · `PAYROLL_ADMIN` runs payroll
and sees compensation · `MANAGER` sees and approves their reporting tree · `EMPLOYEE` sees themselves ·
`AUDITOR` read-only with masked PII.

## Testing

```bash
pnpm --filter jantahr-backend test:unit       # unit tests: formula parser, PF/ESI/PT/LWF, tax, HRA, gratuity, LOP, leave days, attendance, crypto, billing/GST, Supabase JWT + auth guard, direct uploads
pnpm --filter jantahr-backend build && PORT=3002 node packages/backend/dist/main.js &
API=http://localhost:3002 pnpm --filter jantahr-backend test:e2e   # assertions across every module + Supabase sign-in, 2FA, HR resets + RBAC + tenant isolation (needs a freshly seeded DB and the same Supabase Auth as the API)
API=http://localhost:3002 pnpm --filter jantahr-backend test:downloads   # every file the app hands out (payslip, tax statement, letters, ECR/ESI/PT/bank/register/24Q/bonus, MIS, documents, receipts, DPDP exports): status, type, PDF/CSV bytes
pnpm --filter jantahr-backend pdf:samples /tmp/pdf-samples   # renders every PDF from fixture data incl. edge cases (long names, 30+ components, crore amounts); look with `pdftoppm -png` (brew install poppler)
WEB=http://localhost:3000 API=http://localhost:3002 node packages/frontend/scripts/role-walk.mjs   # signs in as each demo role, opens every screen, reports console/API errors, clicks the payslip and tax statement downloads

# cloud edition: start the API with EDITION=cloud BILLING_PROVIDER=mock CRON_SECRET=<32+ chars> RAZORPAY_WEBHOOK_SECRET=<secret>
API=http://localhost:3002 CRON_SECRET=… RAZORPAY_WEBHOOK_SECRET=… pnpm --filter jantahr-backend test:billing   # plans, checkout, GST invoice, seat limits, webhooks, read-only fallback

# against a real Supabase project (no emails sent, cleans up after itself; do not point the e2e suite at one:
# its sign-ups send confirmation emails)
node --env-file=packages/backend/.env packages/backend/test/live-supabase-check.mjs   # checks tokens, admin API, bans, TOTP
```

CI (`.github/workflows/ci.yml`) runs migrations, a schema-drift check, type-checks, unit tests, the e2e suite,
frontend build, `terraform validate` and both Docker builds.

## Deployment

- **Self-hosted (Supabase + OrioleDB, one command):** [`deploy/self-hosted/README.md`](../deploy/self-hosted/README.md)
- **Cloud (Supabase + Vercel, Razorpay billing):** [`docs/deploy-cloud.md`](deploy-cloud.md)
- **Plain containers or AWS:**

```bash
# containers
docker compose --profile app up -d --build    # reads POSTGRES_PASSWORD, JWT_SECRET, ENCRYPTION_KEY from .env

# AWS (Mumbai): VPC, RDS (KMS), S3 documents bucket, Secrets Manager, ECR, ECS Fargate + autoscaling, ALB host routing, WAF
cd infra && cp terraform.tfvars.example terraform.tfvars && terraform init && terraform apply
```

The API applies pending Prisma migrations on start. Set `STORAGE_DRIVER=s3` + `S3_BUCKET` in any multi-node / Fargate
deployment (local-disk storage is dev-only). **Back up `ENCRYPTION_KEY`**: without it encrypted PAN / Aadhaar / bank
fields cannot be recovered.

Environment variables: see `packages/backend/.env.example`.

## Repository layout

| Path | What it holds |
|---|---|
| `packages/backend` | NestJS API, Prisma schema and migrations, payroll engine (`src/modules/payroll/engine`), seed, e2e and billing suites |
| `packages/frontend` | Next.js web app: the signed-in app under `src/app/(app)`, the public site under `src/app/(marketing)`, agent files (llms.txt, Markdown, MCP) under `src/lib/agents` |
| `packages/mobile` | Expo / React Native Android app; `scripts/journey.sh` walks every screen on an emulator in CI |
| `packages/video` | Remotion pitch video |
| `deploy/self-hosted` | One-command self-hosting on the Supabase stack (Postgres 17 + OrioleDB) |
| `infra` | Terraform for AWS ap-south-1 |
| `supabase` | Edge Functions and SQL for the cloud edition |
| `docs` | Design system, legal basis, compliance notes, cloud and Android release guides |
| `website` | The GitHub Pages site |
