<div align="center">

<img src="website/assets/favicon.svg" width="64" height="64" alt="JantaHR logo">

# JantaHR

**Open-source HR and payroll for Indian companies.**<br>
PF, ESI, TDS, professional tax, LWF and the labour codes worked out every month, with a web app for HR and an
Android app for employees. Self-host it free, or use the cloud.

[Website](https://jantahr.devshipit.com) · [Try it free](https://jantahr.devshipit.com/signup) · [All features](https://jantahr.devshipit.com/features) · [Self-host](deploy/self-hosted/README.md) · [Developer guide](docs/development.md) · [Discussions](https://github.com/devag7/jantahr/discussions)

[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-0066cc)](LICENSE)
[![CI](https://github.com/devag7/jantahr/actions/workflows/ci.yml/badge.svg)](https://github.com/devag7/jantahr/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/devag7/jantahr?color=0066cc)](https://github.com/devag7/jantahr/releases)
[![Website](https://img.shields.io/badge/website-jantahr.devshipit.com-1d1d1f)](https://jantahr.devshipit.com)
![Made in India](https://img.shields.io/badge/made%20in-India-1d1d1f)

<img src="website/assets/overview.webp" alt="JantaHR home for an HR manager: a sidebar with every section, pending requests, statutory deadlines, attendance today and payroll cost" width="900">

</div>

## What is JantaHR?

JantaHR is open-source HR and payroll software built for India, for companies of about 10 to 200 people. It keeps one
record per employee and runs the monthly payroll from it, with PF, ESI, TDS, professional tax, labour welfare fund
and labour-code wages calculated for you, prepares the files the EPFO, ESIC and income-tax portals take, and tracks
every statutory due date. Employees and managers handle attendance, leave, payslips and approvals themselves, on the
web or in the Android app. The whole product is AGPL-3.0: run it on your own server at no licence cost, or use
[JantaHR Cloud](https://jantahr.devshipit.com), hosted in India.

## Why teams use it

- **The statutory work is done.** EPF on the ₹25,000 wage ceiling, ESI coverage, professional tax by state (including
  the half-yearly states), labour welfare fund, TDS under the Income-tax Act 2025 in the old and new regimes,
  labour-code wages under the 50% rule, bonus, gratuity and the full and final settlement. Every rule links to its
  notification in [`docs/legal-2026.md`](docs/legal-2026.md).
- **Files ready to upload.** The EPF ECR, the ESI contribution file, professional tax and LWF registers, a bank advice
  for salary transfers, a yearly tax statement for each employee and the quarterly TDS extract, plus a compliance
  calendar that marks each deadline filed with its challan number.
- **You own it.** Self-host the complete product on the Supabase stack (Postgres 17 + OrioleDB) with one command:
  every feature, no employee limit, no licence key.
- **Privacy law built in.** DPDP Act 2023 consent ledger, data export, correction and erasure requests, a breach
  register and retention-aware anonymisation. PAN, Aadhaar and bank numbers are encrypted field by field.

## See it

<table>
<tr>
<td width="50%"><img src="website/assets/payroll.webp" alt="A payroll run with gross pay, deductions, net pay and employer contributions for each employee"></td>
<td width="50%"><img src="website/assets/compliance.webp" alt="Compliance calendar listing salary, TDS, EPF, ESI and return deadlines with their status"></td>
</tr>
<tr>
<td align="center">Payroll: generate, review, approve and pay</td>
<td align="center">Every statutory deadline on one calendar</td>
</tr>
</table>

**The Android app** (in closed testing on Google Play; the same features work in any phone's browser today):

<table>
<tr>
<td align="center"><img src="packages/frontend/public/marketing/app-checkin-360.webp" width="150" alt="Android app home with a Check in button"><br>Check in</td>
<td align="center"><img src="packages/frontend/public/marketing/app-attendance-360.webp" width="150" alt="Android app attendance calendar for the month"><br>Attendance</td>
<td align="center"><img src="packages/frontend/public/marketing/app-leave-360.webp" width="150" alt="Android app leave balances and requests"><br>Leave</td>
<td align="center"><img src="packages/frontend/public/marketing/app-payslips-360.webp" width="150" alt="Android app payslips with take-home pay"><br>Payslips</td>
<td align="center"><img src="packages/frontend/public/marketing/app-approvals-360.webp" width="150" alt="Android app approvals for a manager"><br>Approvals</td>
</tr>
</table>

## Features

| Area | What you get |
|---|---|
| **Core HR** | Employee records, CSV import, departments, directory and org chart, document vault with expiry dates, policies with acknowledgement, announcements |
| **Payroll** | Salary structures from CTC with formulas, loss of pay from attendance, proration, bonus, arrears, loans and advances, TDS projection, investment declarations, payslips |
| **Compliance** | PF, ESI, PT, LWF and TDS calculated; ECR, ESI, PT, bank advice and salary register files; quarterly TDS extract; compliance calendar; statutory bonus; overtime cap |
| **Attendance and leave** | Geo-fenced web and phone check-in with optional selfie, shifts and rosters, biometric devices, leave types with accrual and encashment, comp-off, holiday lists by state |
| **Self-service** | Web app and Android app: attendance, leave, payslips, tax declarations, expenses, helpdesk, approvals for managers |
| **Lifecycle** | Onboarding checklists, resignations, exit clearance, full and final settlement, relieving and experience letters |
| **Hiring and reviews** | Careers page and applicant pipeline, one-step hire, goals, appraisal cycles, calibration and salary revision |
| **Reports** | 18 MIS reports, a custom report builder, attendance anomalies and attrition risk |
| **Security** | Two-factor sign-in, role and reporting-line access, tenant isolation, field encryption, audit trail |

The complete list, with the plan each feature is on and what JantaHR does not do yet, is at
**[jantahr.devshipit.com/features](https://jantahr.devshipit.com/features)**.

## Get started

| | How | |
|---|---|---|
| **Cloud** | Free for up to 20 employees; paid plans per employee a month, with a 14-day trial of every feature. We set up your company free if you are moving from spreadsheets. | [Start free](https://jantahr.devshipit.com/signup) · [Pricing](https://jantahr.devshipit.com/pricing) · [Free setup](https://jantahr.devshipit.com/free-setup) |
| **Self-hosted** | Every feature on your own server, no employee limit, no licence cost. | [Self-hosting guide](deploy/self-hosted/README.md) |
| **From source** | Run the API, web app and a local auth stand-in for development. | [Developer guide](docs/development.md) |

Self-host in one command:

```bash
git clone https://github.com/devag7/jantahr
cd jantahr/deploy/self-hosted
./jantahr.sh setup && ./jantahr.sh up      # Supabase (Postgres 17 + OrioleDB) + JantaHR
```

Open http://localhost:3000, create your company and you are running.

## Editions

| | Self-hosted | Cloud |
|---|---|---|
| Runs on | Your server: the Supabase self-hosting stack (Postgres 17 + OrioleDB, Auth, Storage, Realtime) plus the JantaHR API and web containers | Supabase in Mumbai + Vercel |
| Features | Everything, no seat limit, no licence key | By plan: Free (up to 20 employees), Standard, Professional, Enterprise |
| Billing | None | Razorpay subscriptions per seat, GST invoices |
| Guide | [`deploy/self-hosted/README.md`](deploy/self-hosted/README.md) | [`docs/deploy-cloud.md`](docs/deploy-cloud.md) |

One codebase and one schema serve both; `EDITION` (API) and `NEXT_PUBLIC_EDITION` (web) select the behaviour.

## Built with

| | |
|---|---|
| **API** | NestJS 10 · TypeScript · Prisma 5 · PostgreSQL 16/17 (OrioleDB) |
| **Web** | Next.js 14 (App Router) · React 18 · Tailwind · TanStack Query · Zustand, with a written [design system](docs/design-system.md) |
| **Android** | Expo / React Native, push notifications through Firebase Cloud Messaging |
| **Platform** | Supabase (Auth, Postgres, Storage, Realtime, Edge Functions, pg_cron) · Vercel · Docker · Terraform for AWS ap-south-1 · GitHub Actions |

## Documentation

| Topic | Where |
|---|---|
| Run, test and deploy from source | [`docs/development.md`](docs/development.md) |
| Self-hosting | [`deploy/self-hosted/README.md`](deploy/self-hosted/README.md) |
| Cloud deployment (Supabase + Vercel) | [`docs/deploy-cloud.md`](docs/deploy-cloud.md) |
| Legal basis of every statutory rule | [`docs/legal-2026.md`](docs/legal-2026.md) |
| Compliance notes and known limits | [`docs/compliance.md`](docs/compliance.md) |
| Android app and Play releases | [`docs/android.md`](docs/android.md) |
| Design system | [`docs/design-system.md`](docs/design-system.md) |
| REST API (OpenAPI) and the public MCP server | [jantahr.devshipit.com/developers](https://jantahr.devshipit.com/developers) |

## Known limits

Statutory tables (professional tax, LWF, tax slabs, holidays) are seed defaults that your chartered accountant should
validate before you file. JantaHR prepares the filing files; you upload and pay on the EPFO, ESIC and income-tax
portals. Not built yet: bank-API salary payouts, Tally or accounting exports, SSO (SAML/OIDC), approval chains with
more than one step, an iPhone app (the web app installs to the home screen) and languages other than English. The
full list is in [`docs/compliance.md`](docs/compliance.md) and on the [features page](https://jantahr.devshipit.com/features#not-yet).

## Community

- **Questions and ideas:** [GitHub Discussions](https://github.com/devag7/jantahr/discussions)
- **Bugs, features and statutory rule updates:** [open an issue](https://github.com/devag7/jantahr/issues/new/choose) from one of the templates
- **Contributing:** state rules (professional tax slabs, LWF, holidays) and statutory updates are especially welcome; read [CONTRIBUTING.md](CONTRIBUTING.md)
- **Security:** report privately as described in [SECURITY.md](SECURITY.md)
- **Conduct:** [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)

If JantaHR is useful to you, a star helps other Indian companies find it.

## License

[GNU AGPL-3.0](LICENSE). You may self-host, modify and redistribute JantaHR; if you offer a modified version as a
network service, you must publish your changes under the same licence.
