/**
 * The public site of the cloud edition: its address and the pages anyone may read. One list feeds the sitemap,
 * llms.txt, the Markdown versions served to agents and the MCP server, so a new public page is added here once.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');
export const REPO_URL = 'https://github.com/devag7/jantahr';
export const SITE_NAME = 'JantaHR';
export const SITE_TITLE = 'JantaHR: HRMS and payroll software for India';
export const SITE_DESCRIPTION = 'India-first HR & payroll: PF, ESI, TDS, PT, leave, attendance and self-service in one place.';
export const SITE_IMAGE = '/marketing/overview.webp';

export const absoluteUrl = (path: string) => `${SITE_URL}${path === '/' ? '/' : path}`;

export interface PublicPage { path: string; title: string; description: string; group: 'product' | 'company' | 'developers' | 'legal' }

export const PUBLIC_PAGES: PublicPage[] = [
  { path: '/', title: 'JantaHR home', description: 'What JantaHR does: monthly payroll with PF, ESI, TDS and professional tax, a compliance calendar, and employee self-service.', group: 'product' },
  { path: '/features', title: 'JantaHR features', description: 'Every JantaHR feature in one list, from payroll and statutory files to attendance, leave, the Android app and hiring, with the plan each is on and how-to answers.', group: 'product' },
  { path: '/pricing', title: 'JantaHR pricing', description: 'Plans and per-employee prices in rupees, what each plan includes, the free plan and the trial.', group: 'product' },
  { path: '/free-setup', title: 'Free setup', description: 'We import your employees, set up salaries, leave and attendance, and go through your first payroll run with you, at no cost.', group: 'product' },
  { path: '/hrms-software', title: 'HRMS software for India', description: 'One HRMS for Indian companies: employee records, leave, attendance, payroll, PF, ESI, TDS and the labour codes, free for up to 20 employees with payroll on paid plans.', group: 'product' },
  { path: '/payroll-software', title: 'Payroll software for India', description: 'Monthly payroll with PF, ESI, TDS, professional tax and labour welfare fund, payslips, bank advice, filing files and a compliance calendar.', group: 'product' },
  { path: '/pf-calculator', title: 'PF and ESI calculator', description: 'Employee and employer PF and ESI for any salary: the 12% PF split into EPS and EPF, EDLI and admin charges, 0.75% and 3.25% ESI, on the ₹25,000 PF ceiling and the labour codes\' 50% wage rule.', group: 'product' },
  { path: '/hra-calculator', title: 'HRA calculator', description: 'HRA exemption for the year under the old tax regime: the least of HRA received, rent minus 10% of basic, and 50% or 40% of basic, with the eight metro cities from 2026-27.', group: 'product' },
  { path: '/salary-calculator', title: 'In-hand salary calculator', description: 'CTC to monthly take-home pay: gross salary, PF, ESI, professional tax by state and income tax in the new or old regime, with a salary structure format worked out for a ₹6 lakh CTC.', group: 'product' },
  { path: '/gratuity-calculator', title: 'Gratuity calculator', description: 'Gratuity on leaving for any salary and length of service: 15 × wages × years ÷ 26, the ₹20 lakh cap, the labour codes\' 50% wage rule and the one-year rule for fixed-term staff.', group: 'product' },
  { path: '/full-and-final-settlement-calculator', title: 'Full and final settlement calculator', description: 'Full and final (FnF) settlement for a leaving employee in India: salary for days worked, leave encashment, gratuity and bonus, less notice pay and loans, with the labour codes\' 50% wage rule and the 2-working-day deadline.', group: 'product' },
  { path: '/salary-slip-format', title: 'Free salary slip generator', description: 'A free salary slip (payslip) generator in the usual Indian format, with no sign-up: earnings for paid days, PF, ESI, professional tax and TDS, net pay in words, downloaded as a PDF from the browser.', group: 'product' },
  { path: '/attendance-app', title: 'Attendance app for employees', description: 'Employee attendance from the phone or browser: geo-fenced check-in with an optional selfie, shifts and rosters, a monthly calendar with corrections, and loss of pay in payroll. Free for up to 20 employees.', group: 'product' },
  { path: '/leave-management-system', title: 'Leave management system', description: 'Online leave management for Indian companies: leave types, accrual, carry forward, encashment and comp-off, mobile apply and one-tap approval, and loss of pay in payroll. Free for up to 20 employees.', group: 'product' },
  { path: '/payroll-software-for-small-business', title: 'Payroll software for small business in India', description: 'What JantaHR, Zoho Payroll, Kredily, greytHR, RazorpayX Payroll and Keka cost a small Indian company at 10, 25 and 50 employees, from each pricing page, and which one suits which company.', group: 'product' },
  { path: '/greythr-alternative', title: 'greytHR alternatives in India', description: 'Monthly payroll cost on JantaHR and greytHR for 10 to 100 employees, what each includes, and when greytHR suits better.', group: 'product' },
  { path: '/zoho-payroll-alternative', title: 'Zoho Payroll alternative', description: 'Monthly cost of JantaHR and Zoho Payroll for 10 to 100 employees, for payroll alone and with leave and attendance, and where Zoho Payroll costs less.', group: 'product' },
  { path: '/keka-alternative', title: 'Keka alternatives in India', description: 'JantaHR\'s published per-employee prices and what Standard covers, against Keka\'s quote-only pricing, and when Keka suits better.', group: 'product' },
  { path: '/kredily-alternative', title: 'Kredily alternative', description: 'What Kredily\'s free and paid plans list against JantaHR\'s, the monthly cost for 10 to 100 employees, and where Kredily is the better or cheaper choice.', group: 'product' },
  { path: '/open-source-hrms', title: 'Open-source HRMS', description: 'Open-source HR and payroll for India under AGPL-3.0, with PF, ESI, PT and TDS built in, compared with Frappe HR and Horilla, self-hosted or on JantaHR Cloud.', group: 'product' },
  { path: '/free-hr-software', title: 'Free HR software for small businesses in India', description: 'What JantaHR, Kredily, Zoho Payroll, Frappe HR, Horilla and greytHR give a small Indian company for free, JantaHR\'s Free plan for up to 20 employees, what paid plans add, and the free self-hosted edition.', group: 'product' },
  { path: '/free-payroll-software', title: 'Free payroll software', description: 'Free payroll with PF, ESI, PT, TDS, payslips and statutory files for small Indian companies, what happens as you grow, the free self-hosted edition, and how Zoho Payroll and Kredily compare.', group: 'product' },
  { path: '/self-hosting', title: 'Self-hosting JantaHR', description: 'Run the complete product on your own servers with Docker and Supabase: what is in the stack and the three setup steps.', group: 'product' },
  { path: '/developers', title: 'JantaHR developer resources', description: 'Source code, the REST API with its OpenAPI specification and authentication, the MCP server, and the machine-readable files this site publishes.', group: 'developers' },
  { path: '/about', title: 'About JantaHR', description: 'What JantaHR is, who it is for, how the open-source and cloud editions relate, and who runs this site.', group: 'company' },
  { path: '/status', title: 'JantaHR status', description: 'Live status and uptime of JantaHR Cloud from checks every 5 minutes: the current state, this month and each day since measuring began, incidents, and how it is measured.', group: 'company' },
  { path: '/contact', title: 'Contact JantaHR', description: 'Business name, email, hours and how to raise billing, privacy and grievance requests.', group: 'company' },
  { path: '/legal/terms', title: 'JantaHR terms of service', description: 'The agreement for using JantaHR Cloud: the service, plans and billing, trials and the Free plan, your data, acceptable use, liability and governing law.', group: 'legal' },
  { path: '/legal/privacy', title: 'JantaHR privacy notice', description: 'What personal data is processed, why, where it is stored, and rights under the DPDP Act 2023.', group: 'legal' },
  { path: '/legal/refunds', title: 'JantaHR cancellation and refunds', description: 'How JantaHR Cloud billing works, how to cancel or reduce seats, when a payment is refunded and how long a refund takes.', group: 'legal' },
  { path: '/legal/sla', title: 'JantaHR service level agreement', description: 'The Enterprise plan\'s 99.9% monthly uptime commitment: how uptime is measured, the service credits when a month falls short, what is excluded and how to claim.', group: 'legal' },
  { path: '/legal/delete-account', title: 'Delete a JantaHR account', description: 'How to delete a JantaHR account and its data, what is kept and for how long.', group: 'legal' },
  { path: '/legal/shipping', title: 'JantaHR shipping and delivery', description: 'JantaHR is software delivered online: when access starts after payment.', group: 'legal' },
];

export const isPublicPage = (path: string) => PUBLIC_PAGES.some((p) => p.path === (path.replace(/\/+$/, '') || '/'));

/** The one-line description a public page uses in search results, from the same list as llms.txt and the sitemap. */
export const pageDescription = (path: string) => PUBLIC_PAGES.find((p) => p.path === path)?.description;
