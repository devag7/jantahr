import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { relatedFor } from '@/components/marketing/related';
import { FEATURE_LABELS, PLANS, TRIAL_DAYS, formatRupees } from '@/lib/plans';
import { GREYTHR, GREYTHR_GROWTH, GREYTHR_PLANS_CHECKED, KREDILY, KREDILY_CHECKED, ZOHO, ZOHO_CHECKED } from '@/components/marketing/rivals.constants';

/**
 * Frappe HR (https://frappe.io/hr) on OSS_CHECKED: "100% open source"; self-host or a managed cloud, no licence fee.
 * Horilla (https://github.com/horilla/horilla-hr) on OSS_CHECKED: LGPL-2.1; employees, attendance, leave, payroll,
 * recruitment, performance and more; the README does not name PF, ESI, PT or TDS.
 */
const OSS_CHECKED = '30 December 2026';

export const metadata: Metadata = {
  title: 'Free HR software for small businesses in India, compared',
  description: 'What JantaHR, Kredily, Zoho Payroll, Frappe HR, Horilla and greytHR give a small Indian company for free, from each vendor\'s own page, and which one fits. JantaHR is free for up to 20 employees, with payroll free for up to 10.',
  alternates: { canonical: '/free-hr-software' },
};

const plan = (key: string) => PLANS.find((p) => p.key === key);
const free = plan('FREE');
const standard = plan('STANDARD');
const professional = plan('PROFESSIONAL');
const monthly = (key: string) => { const p = plan(key)?.pricePaise; return p ? `${formatRupees(p.MONTHLY)} per employee a month` : ''; };
/** Features a plan adds over the one below it, in the words of the plan list. */
const added = (upper?: typeof free, lower?: typeof free) => (upper?.features ?? []).filter((f) => !(lower?.features ?? []).includes(f)).map((f) => FEATURE_LABELS[f]);

export default function FreeHrSoftwarePage() {
  const limit = free?.maxEmployees ?? 20;
  return (
    <SolutionPage
      nav="Free plan"
      title="Free HR software for small teams in India."
      lead={`Up to ${limit} employees free, forever: leave, attendance with geo-fenced check-in, employee self-service and DPDP privacy tools.`}
      primary={{ href: '/signup', label: 'Start for free' }}
      secondary={{ href: '/self-hosting', label: 'Self-host it' }}
      sections={[
        { title: `Free for up to ${limit} employees`, points: (free?.features ?? []).map((f) => FEATURE_LABELS[f]) },
        { title: 'Free HR software in India, compared', text: 'What each product gives a small company for nothing, from its own website on the date shown.', points: [
          `JantaHR: free for up to ${limit} employees with leave, attendance and self-service${free?.freePayrollMax ? `, and payroll with PF, ESI, PT and TDS for up to ${free.freePayrollMax}` : ''}. Or self-host every feature with no employee limit.`,
          `Kredily: a Free Forever plan for unlimited employees with payroll, attendance, leave and the mobile app, "subject to active usage policy" (${KREDILY_CHECKED}). The most generous free plan if the policy suits you; paid plans start at a ${KREDILY.minSeats}-employee minimum.`,
          `Zoho Payroll: payroll free for up to ${ZOHO.freeUpTo} employees with EPF, ESI, PT and TDS; leave and attendance are on its paid Premium plan (${ZOHO_CHECKED}).`,
          `Frappe HR: "100% open source", free to self-host or on a paid managed cloud. A good fit if you already run ERPNext (${OSS_CHECKED}).`,
          `Horilla: open source under LGPL-2.1, with recruitment, performance, helpdesk, asset and project modules; its README does not list Indian statutory deductions, so check its payroll for PF and ESI (${OSS_CHECKED}).`,
          `greytHR: no free plan, a ${GREYTHR.trialDays}-day trial. Essential is ₹${GREYTHR.base.toLocaleString('en-IN')} a month for ${GREYTHR.included} employees; attendance needs Growth at ₹${GREYTHR_GROWTH.base.toLocaleString('en-IN')} (${GREYTHR_PLANS_CHECKED}).`,
        ], link: { href: '/payroll-software-for-small-business', label: 'Payroll prices at 10, 25 and 50 employees' } },
        { title: 'When you need payroll', text: `${free?.freePayrollMax ? `Payroll is free for up to ${free.freePayrollMax} employees. Above that, the` : 'The'} Standard plan, at ${monthly('STANDARD')}, adds:`, points: added(standard, free), link: { href: '/free-payroll-software', label: 'What free payroll includes' } },
        { title: 'When you need more', text: `The Professional plan, at ${monthly('PROFESSIONAL')}, adds:`, points: added(professional, standard) },
        { title: 'Or run it yourself, free', text: 'JantaHR is open source under the AGPL-3.0 licence. The self-hosted edition is the same code with every feature and no employee limit, on your own servers with Docker and Supabase.' },
        { title: 'Try every feature first', text: `A new workspace starts with ${TRIAL_DAYS} days of every Professional feature, with no card needed. When the trial ends, a team of up to ${limit} moves to the Free plan and nothing is deleted.` },
        { title: 'Made for Indian workplaces', text: 'Leave policies with accrual, encashment and comp-off, check-in from the office radius with an optional selfie, and the consent, export and erasure tools the DPDP Act asks for. Data is stored in India.' },
      ]}
      faq={[
        { q: 'What is the best free HR software for small businesses in India?', a: `It depends on what you need free. For leave, attendance and self-service for up to ${limit} people with payroll for the first ${free?.freePayrollMax ?? 10}, JantaHR. For a free plan at any headcount, Kredily, within its usage policy. For free payroll alone up to ${ZOHO.freeUpTo}, Zoho Payroll. To host it yourself, JantaHR, Frappe HR or Horilla.` },
        { q: 'Is the Free plan really free forever?', a: `Yes, for teams of up to ${limit} employees. Adding employee ${limit + 1} needs a paid plan.` },
        { q: 'Does the Free plan include payroll?', a: free?.freePayrollMax ? `Yes, for up to ${free.freePayrollMax} employees: payroll with PF, ESI, PT and TDS, payslips and statutory files. Larger teams, onboarding and exits are on the Standard plan, and the ${TRIAL_DAYS}-day trial opens everything.` : `No. Payroll, statutory filings, onboarding and exits start on the Standard plan. During the ${TRIAL_DAYS}-day trial you can try them all.` },
        { q: 'Can we move to self-hosting later?', a: 'Yes. Both editions run the same code and database schema, so a Postgres dump from one restores into the other.' },
      ]}
      related={relatedFor('/free-hr-software')}
      closing={{ title: 'Set up your team today.', text: `Free for up to ${limit} employees. We can set it up for you at no cost.`, cta: { href: '/signup', label: 'Start for free' } }}
    />
  );
}
