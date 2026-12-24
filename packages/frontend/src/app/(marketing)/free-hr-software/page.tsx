import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { FEATURE_LABELS, PLANS, TRIAL_DAYS, formatRupees } from '@/lib/plans';

export const metadata: Metadata = {
  title: 'Free HR software for small teams',
  description: 'Free for up to 20 employees: leave, attendance with geo-fenced check-in, employee self-service and DPDP privacy tools. Or self-host every feature for free.',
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
        { title: 'When you need payroll', text: `${free?.freePayrollMax ? `Payroll is free for up to ${free.freePayrollMax} employees. Above that, the` : 'The'} Standard plan, at ${monthly('STANDARD')}, adds:`, points: added(standard, free), link: { href: '/free-payroll-software', label: 'What free payroll includes' } },
        { title: 'When you need more', text: `The Professional plan, at ${monthly('PROFESSIONAL')}, adds:`, points: added(professional, standard) },
        { title: 'Or run it yourself, free', text: 'JantaHR is open source under the AGPL-3.0 licence. The self-hosted edition is the same code with every feature and no employee limit, on your own servers with Docker and Supabase.' },
        { title: 'Try every feature first', text: `A new workspace starts with ${TRIAL_DAYS} days of every Professional feature, with no card needed. When the trial ends, a team of up to ${limit} moves to the Free plan and nothing is deleted.` },
        { title: 'Made for Indian workplaces', text: 'Leave policies with accrual, encashment and comp-off, check-in from the office radius with an optional selfie, and the consent, export and erasure tools the DPDP Act asks for. Data is stored in India.' },
      ]}
      faq={[
        { q: 'Is the Free plan really free forever?', a: `Yes, for teams of up to ${limit} employees. Adding employee ${limit + 1} needs a paid plan.` },
        { q: 'Does the Free plan include payroll?', a: free?.freePayrollMax ? `Yes, for up to ${free.freePayrollMax} employees: payroll with PF, ESI, PT and TDS, payslips and statutory files. Larger teams, onboarding and exits are on the Standard plan, and the ${TRIAL_DAYS}-day trial opens everything.` : `No. Payroll, statutory filings, onboarding and exits start on the Standard plan. During the ${TRIAL_DAYS}-day trial you can try them all.` },
        { q: 'Can we move to self-hosting later?', a: 'Yes. Both editions run the same code and database schema, so a Postgres dump from one restores into the other.' },
      ]}
      closing={{ title: 'Set up your team today.', text: `Free for up to ${limit} employees. We can set it up for you at no cost.`, cta: { href: '/signup', label: 'Start for free' } }}
    />
  );
}
