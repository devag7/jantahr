<div align="center">

<a href="https://jantahr.devshipit.com"><img src=".github/social-preview.png" alt="JantaHR: payroll that keeps up with Indian law" width="880"></a>

### Open-source HR and payroll for Indian companies

PF, ESI, TDS, professional tax, LWF and the labour codes worked out every month.<br>
A web app for HR, an Android app for employees. Self-host it free, or use the cloud.

[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-0066cc)](LICENSE)
[![CI](https://github.com/devag7/jantahr/actions/workflows/ci.yml/badge.svg)](https://github.com/devag7/jantahr/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/devag7/jantahr?color=0066cc)](https://github.com/devag7/jantahr/releases)
[![Website](https://img.shields.io/badge/website-jantahr.devshipit.com-1d1d1f)](https://jantahr.devshipit.com)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-0066cc)](CONTRIBUTING.md)
![Made in India](https://img.shields.io/badge/made%20in-India-1d1d1f)
[![GitHub stars](https://img.shields.io/github/stars/devag7/jantahr?style=social)](https://github.com/devag7/jantahr)
[![Follow @devag7](https://img.shields.io/github/followers/devag7?label=Follow%20%40devag7&style=social)](https://github.com/devag7)

**[Website](https://jantahr.devshipit.com)** · **[Try it free](https://jantahr.devshipit.com/signup)** · [All features](https://jantahr.devshipit.com/features) · [Self-host](deploy/self-hosted/README.md) · [Developer guide](docs/development.md) · [Discussions](https://github.com/devag7/jantahr/discussions)

Free tools, no sign-up: [Gratuity calculator](https://jantahr.devshipit.com/gratuity-calculator) · [Salary slip generator](https://jantahr.devshipit.com/salary-slip-format) · [In-hand salary calculator](https://jantahr.devshipit.com/salary-calculator) · [HRA calculator](https://jantahr.devshipit.com/hra-calculator) · [PF and ESI calculator](https://jantahr.devshipit.com/pf-calculator)

⭐ If JantaHR is useful to your team, <a href="https://github.com/devag7/jantahr">star the repo</a> so other Indian companies can find it.

<br>

<img src="website/assets/demo.gif" alt="A tour of JantaHR: the Home page, a payroll run, the compliance calendar, attendance, hiring and the Android app" width="880">

</div>

<br>

## What is JantaHR?

JantaHR is open-source HR and payroll software built for India, for companies of about 10 to 200 people. It keeps one
record per employee and runs the monthly payroll from it, with PF, ESI, TDS, professional tax, labour welfare fund
and labour-code wages calculated for you, prepares the EPF ECR and ESI files, a bank advice and the quarterly TDS
extract, and tracks every statutory due date. Employees and managers handle attendance, leave, payslips and
approvals themselves, on the web or in the Android app. The whole product is AGPL-3.0: run it on your own server at
no licence cost, or use [JantaHR Cloud](https://jantahr.devshipit.com), hosted in India.

## Quick start

| | | |
|---|---|---|
| **Cloud** | Free for up to 20 employees, a 14-day trial of every feature, and free setup if you are moving from spreadsheets | [**Start free →**](https://jantahr.devshipit.com/signup) |
| **Self-hosted** | Every feature on your own server, no employee limit, no licence key | [Self-hosting guide →](deploy/self-hosted/README.md) |
| **From source** | API, web app and a local auth stand-in for development | [Developer guide →](docs/development.md) |

```bash
git clone https://github.com/devag7/jantahr
cd jantahr/deploy/self-hosted
./jantahr.sh setup && ./jantahr.sh up      # Supabase (Postgres 17 + OrioleDB) + JantaHR, then open http://localhost:3000
```

## Why teams use it

<table>
<tr>
<td width="50%" valign="top">

**The statutory work is done**<br>
EPF on the ₹25,000 wage ceiling, ESI coverage, professional tax by state (including the half-yearly states), labour
welfare fund, TDS under the Income-tax Act 2025 in both regimes, labour-code wages under the 50% rule, bonus,
gratuity and the final settlement. Every rule links to its notification in [`docs/legal-2026.md`](docs/legal-2026.md).

</td>
<td width="50%" valign="top">

**Files ready to upload**<br>
The EPF ECR, the ESI contribution file, a professional tax report, a bank advice, a salary register, a yearly tax
statement per employee and the quarterly TDS extract, with a compliance calendar that marks each deadline filed with
its challan number.

</td>
</tr>
<tr>
<td valign="top">

**You own it**<br>
Self-host the complete product on the Supabase stack (Postgres 17 + OrioleDB) with one command: every feature, no
employee limit, no licence key. Your data stays where you put it.

</td>
<td valign="top">

**Privacy law built in**<br>
DPDP Act 2023 consent ledger, data export, correction and erasure requests, a breach register and retention-aware
anonymisation. PAN, Aadhaar and bank numbers are encrypted field by field.

</td>
</tr>
</table>

## Feature tour

<details open>
<summary><b>Payroll</b>: from attendance to payslips in one run</summary>
<br>

Salary structures built from CTC with formulas, loss of pay and proration from attendance, bonus, arrears, loans and
salary advances, TDS projected under the old and new regimes, investment declarations, and payslips published the
moment you approve.

<img src="website/assets/payroll.webp" alt="A payroll run with gross pay, deductions, net pay and employer contributions for each employee" width="820">
</details>

<details>
<summary><b>Compliance</b>: every due date on one calendar</summary>
<br>

PF, ESI, professional tax and LWF calculated each month; the EPF ECR, ESI, professional tax, bank advice and salary
register files; the quarterly TDS extract for Form 24Q (Form 138); statutory bonus; the OSH Code overtime cap; and
every deadline marked filed with its challan number.

<img src="website/assets/compliance.webp" alt="Compliance calendar listing salary, TDS, EPF, ESI and return deadlines with their status" width="820">
</details>

<details>
<summary><b>Attendance and leave</b>: check-in from the office, leave by your rules</summary>
<br>

Geo-fenced check-in from a browser or phone with an optional selfie, shifts and rotating rosters with late and early
grace, biometric devices, corrections approved by the manager, leave types with accrual, carry forward and
encashment, comp-off, and holiday lists by state.

<img src="packages/frontend/public/marketing/attendance-1080.webp" alt="An employee's attendance page with check-in, the month's counts and the calendar" width="820">
</details>

<details>
<summary><b>Hiring and reviews</b>: careers page to appraisal</summary>
<br>

A public careers page that takes applications, a pipeline from applied to hired, one-step hire into an employee
record, weighted goals, appraisal cycles with calibration, and salary revisions that flow into payroll.

<img src="packages/frontend/public/marketing/recruitment-1080.webp" alt="Recruitment pipeline with applicants in the applied, screening and interview stages" width="820">
</details>

<details>
<summary><b>Android app</b>: self-service for employees and managers</summary>
<br>

Check in, see the month, apply for leave, open payslips, file expenses and approve requests. In closed testing on
Google Play; the same features work in any phone's browser today, and the web app installs to the home screen.

<table>
<tr>
<td align="center"><img src="packages/frontend/public/marketing/app-checkin-360.webp" width="140" alt="Android app home with a Check in button"><br><sub>Check in</sub></td>
<td align="center"><img src="packages/frontend/public/marketing/app-attendance-360.webp" width="140" alt="Android app attendance calendar for the month"><br><sub>Attendance</sub></td>
<td align="center"><img src="packages/frontend/public/marketing/app-leave-360.webp" width="140" alt="Android app leave balances and requests"><br><sub>Leave</sub></td>
<td align="center"><img src="packages/frontend/public/marketing/app-payslips-360.webp" width="140" alt="Android app payslips with take-home pay"><br><sub>Payslips</sub></td>
<td align="center"><img src="packages/frontend/public/marketing/app-approvals-360.webp" width="140" alt="Android app approvals for a manager"><br><sub>Approvals</sub></td>
</tr>
</table>
</details>

<details>
<summary><b>Everything else</b>: core HR, exits, expenses, reports, security</summary>
<br>

| Area | What you get |
|---|---|
| **Core HR** | Employee records, CSV import, departments, directory and org chart, document vault with expiry dates, policies with acknowledgement, announcements |
| **Lifecycle** | Onboarding checklists, resignations, exit clearance, full and final settlement, relieving and experience letters |
| **Expenses and helpdesk** | Claims with receipt photos paid through payroll, travel requests, HR helpdesk tickets |
| **Reports** | MIS reports, a custom report builder, attendance anomalies and attrition risk |
| **Security** | Two-factor sign-in, six roles plus reporting-line access, tenant isolation, field encryption, audit trail |
| **Developers** | REST API with an OpenAPI description, every public page as Markdown, `llms.txt` and a public MCP server |

</details>

The complete list, with the plan each feature is on and what JantaHR does not do yet:
**[jantahr.devshipit.com/features](https://jantahr.devshipit.com/features)**.

## By the numbers

| | |
|---|---|
| **13** feature groups and **88** features, each with its plan | [features page](https://jantahr.devshipit.com/features) |
| **18** ready-made MIS reports, plus a custom report builder | Reports |
| Professional tax slabs for **11** states, labour welfare fund for **5** | seeded defaults your CA confirms |
| **8** leave types and a salary structure created for every new company | India defaults |
| **6** roles: super admin, HR admin, payroll admin, auditor, manager, employee | plus reporting-line scope |
| **1** command to self-host the whole product | `./jantahr.sh setup && ./jantahr.sh up` |

## Architecture

One codebase and one schema serve both editions; `EDITION` (API) and `NEXT_PUBLIC_EDITION` (web) select the
behaviour. The cloud edition runs like this:

```mermaid
flowchart LR
  B([Browser and Android app]) --> V[Vercel: one domain]
  V --> W[Web app<br/>Next.js]
  V --> A[API<br/>NestJS, Mumbai]
  A --> P[(Supabase Postgres)]
  A --> S[(Supabase Storage)]
  A --> R[Supabase Realtime]
  B --> AU[Supabase Auth<br/>password, email link, Google, TOTP]
  B --> S
  C[Supabase pg_cron] --> E[Edge Function<br/>jobs-dispatch] --> A
  Z[Razorpay] --> A
  A --> F[Firebase Cloud Messaging] --> B
```

Self-hosted, the same API and web containers run beside the Supabase self-hosting stack (Postgres 17 + OrioleDB,
Auth, Storage, Realtime) on your server; scheduled jobs run inside the API.

<details>
<summary><b>Editions side by side</b></summary>
<br>

| | Self-hosted | Cloud |
|---|---|---|
| Runs on | Your server | Supabase in Mumbai + Vercel |
| Features | Everything, no seat limit, no licence key | By plan: Free (up to 20 employees), Standard, Professional, Enterprise |
| Billing | None | Razorpay subscriptions per seat, GST invoices |
| Guide | [`deploy/self-hosted/README.md`](deploy/self-hosted/README.md) | [`docs/deploy-cloud.md`](docs/deploy-cloud.md) |

</details>

## Built with

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js_14-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_18-20232A?logo=react&logoColor=61DAFB)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-0F172A?logo=tailwindcss&logoColor=38BDF8)
![NestJS](https://img.shields.io/badge/NestJS_10-E0234E?logo=nestjs&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma_5-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL_17-4169E1?logo=postgresql&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-1C1C1C?logo=supabase&logoColor=3ECF8E)
![Expo](https://img.shields.io/badge/Expo-000020?logo=expo&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)
![Terraform](https://img.shields.io/badge/Terraform-844FBA?logo=terraform&logoColor=white)

The web app follows a written [design system](docs/design-system.md); the payroll engine lives in
[`packages/backend/src/modules/payroll/engine`](packages/backend/src/modules/payroll/engine).

## Roadmap

Shipped in 1.1:

- [x] Native Android app for employees and managers (in closed testing on Google Play)
- [x] Push notifications to the Android app (Firebase Cloud Messaging; on once the server has its FCM key)
- [x] A left-sidebar web app with search for people and pages
- [x] A public features page and agent-readable site (Markdown, `llms.txt`, MCP)
- [x] Free setup for companies moving from spreadsheets

Not built yet (contributions welcome):

- [ ] Android app public on Google Play
- [ ] iPhone app (today the web app installs to the home screen)
- [ ] The official Form 16 (Form 130) and the FVU file for the quarterly TDS return
- [ ] Bank-API salary payouts
- [ ] Tally and accounting exports
- [ ] SSO (SAML / OIDC) and approval chains with more than one step
- [ ] Languages other than English

Statutory tables (professional tax, LWF, tax slabs, holidays) are seed defaults your chartered accountant should
confirm before you file; JantaHR prepares the files, and you upload and pay on the EPFO, ESIC and income-tax portals.
More in [`docs/compliance.md`](docs/compliance.md).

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

## Community

- **Questions and ideas:** [GitHub Discussions](https://github.com/devag7/jantahr/discussions)
- **Bugs, features and statutory rule updates:** [open an issue](https://github.com/devag7/jantahr/issues/new/choose) from one of the templates
- **Contributing:** state rules (professional tax slabs, LWF, holidays) and statutory updates are especially welcome; read [CONTRIBUTING.md](CONTRIBUTING.md)
- **Security:** report privately as described in [SECURITY.md](SECURITY.md)
- **Conduct:** [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)

<div align="center">
<br>

**If JantaHR saves you a spreadsheet, [give it a star](https://github.com/devag7/jantahr/stargazers): it helps other Indian companies find it.**

</div>

## License

[GNU AGPL-3.0](LICENSE). You may self-host, modify and redistribute JantaHR; if you offer a modified version as a
network service, you must publish your changes under the same licence.

Listed on [Open Source Alternative](https://opensourcealternative.dev/)
