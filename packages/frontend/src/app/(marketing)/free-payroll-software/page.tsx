import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { relatedFor } from '@/components/marketing/related';
import { KREDILY_CHECKED, ZOHO, ZOHO_CHECKED } from '@/components/marketing/rivals.constants';
import { FEATURE_LABELS, PLANS, TRIAL_DAYS, formatRupees } from '@/lib/plans';
import { pageDescription } from '@/lib/site/site';

export const metadata: Metadata = {
  title: 'Free payroll software for small Indian companies',
  description: pageDescription('/free-payroll-software'),
  alternates: { canonical: '/free-payroll-software' },
};

const free = PLANS.find((p) => p.key === 'FREE');
const standard = PLANS.find((p) => p.key === 'STANDARD');

export default function FreePayrollSoftwarePage() {
  const payrollLimit = free?.freePayrollMax ?? null;
  const freeLimit = free?.maxEmployees ?? 20;
  const standardPrice = standard?.pricePaise ? `${formatRupees(standard.pricePaise.ANNUAL)} per employee a month billed yearly, or ${formatRupees(standard.pricePaise.MONTHLY)} monthly` : 'a price per employee a month';
  const included = [
    ...(payrollLimit ? [FEATURE_LABELS.payroll, FEATURE_LABELS.statutory] : []),
    ...(free?.features ?? []).map((f) => FEATURE_LABELS[f]),
  ];
  return (
    <SolutionPage
      nav="Free payroll"
      title="Free payroll software for small Indian companies."
      lead={payrollLimit
        ? `Run monthly payroll with PF, ESI, professional tax and TDS, payslips and statutory files for free, for companies of up to ${payrollLimit} employees. Leave and attendance stay free up to ${freeLimit}.`
        : `HR, leave and attendance free for up to ${freeLimit} employees, payroll on Standard, and a self-hosted edition with every feature for free.`}
      primary={{ href: '/signup', label: 'Start for free' }}
      secondary={{ href: '/free-setup', label: 'Get free setup' }}
      sections={[
        {
          title: payrollLimit ? `What is free for up to ${payrollLimit} employees` : `What is free for up to ${freeLimit} employees`,
          text: payrollLimit ? `JantaHR Cloud’s Free plan, with no card and no time limit. Payroll and statutory work are included while you have ${payrollLimit} or fewer active employees; the rest is free up to ${freeLimit}.` : undefined,
          points: included,
        },
        {
          title: payrollLimit ? `When you grow past ${payrollLimit} employees` : 'When you need payroll',
          text: payrollLimit
            ? `Payroll turns read-only, with every past run and payslip still visible, until you choose the Standard plan at ${standardPrice}${standard ? `, billed for at least ${standard.minSeats} employees` : ''}. Leave, attendance and employee records stay free up to ${freeLimit}. Standard also adds onboarding, exits and full and final settlement, expenses and a helpdesk.`
            : `The Standard plan, at ${standardPrice}, adds payroll with PF, ESI, PT, LWF and TDS, statutory files, onboarding, exits, expenses and a helpdesk.`,
        },
        {
          title: 'Or run it yourself, free, at any size',
          text: 'JantaHR is open source under AGPL-3.0. The self-hosted edition is the same code with every feature, payroll included, and no employee limit, on your own servers with Docker and Supabase.',
        },
        {
          title: 'How other free payroll plans compare',
          points: [
            `Zoho Payroll: free for up to ${ZOHO.freeUpTo} employees with EPF, ESI, PT, LWF and TDS (its pricing page on ${ZOHO_CHECKED}). Leave and attendance are on its Premium plan or in Zoho People.`,
            `Kredily: its Free Forever plan lists payroll with PF, ESI, PT and TDS calculation for unlimited employees, subject to an active usage policy; challans, Form 16 and salary payouts are on paid plans (its pricing page on ${KREDILY_CHECKED}).`,
            payrollLimit ? `JantaHR: free payroll and statutory files for up to ${payrollLimit} employees, leave and geo-fenced attendance free up to ${freeLimit}, and the code is open source.` : `JantaHR: HR, leave and attendance free up to ${freeLimit}, payroll on Standard, and the code is open source.`,
          ],
        },
        {
          title: 'Made for Indian payroll rules',
          text: 'PF with the wage ceiling and the labour codes’ 50% wage rule, ESI, professional tax by state, TDS under the new and old regimes, and a compliance calendar for the due dates. Data is stored in India, in Supabase’s Mumbai region.',
        },
        {
          title: 'We set it up for you',
          text: `Send us your employee list and last month’s salary sheet and we import it and go through your first payroll run with you, at no cost. A new workspace also starts with ${TRIAL_DAYS} days of every feature, with no card.`,
        },
      ]}
      faq={[
        { q: 'Is the payroll really free?', a: payrollLimit ? `Yes, on JantaHR Cloud for companies with up to ${payrollLimit} active employees, with no time limit: payroll with PF, ESI, PT and TDS, payslips and the statutory files.` : `Payroll is on the Standard plan on JantaHR Cloud. The self-hosted edition is free with payroll included.` },
        { q: `What happens when we hire employee ${(payrollLimit ?? freeLimit) + 1}?`, a: payrollLimit ? `Payroll becomes read-only until you choose a paid plan; nothing is deleted. Leave, attendance and employee records stay free up to ${freeLimit} employees.` : `Adding employee ${freeLimit + 1} needs a paid plan.` },
        { q: 'Is there a free payroll option for larger companies?', a: 'Yes: self-host JantaHR. The self-hosted edition is free under AGPL-3.0 with every feature and no employee limit. You run the servers and keep the data.' },
        { q: 'Does free payroll include the PF ECR and Form 24Q?', a: payrollLimit ? `Yes. Up to ${payrollLimit} employees the Free plan includes the statutory files: ${FEATURE_LABELS.statutory}. Have your chartered accountant review them before filing.` : 'Statutory files come with payroll on the Standard plan.' },
        { q: 'Which is better, JantaHR, Zoho Payroll or Kredily?', a: `It depends on what you need. For payroll calculation alone at larger headcounts, Kredily’s free plan costs less. ${payrollLimit ? `For payroll alone at up to ${Math.min(payrollLimit, ZOHO.freeUpTo)} employees, Zoho Payroll and JantaHR are both free.` : `For payroll alone at up to ${ZOHO.freeUpTo} employees, Zoho Payroll is free.`} If you also want leave and attendance in the same app, or open source and self-hosting, JantaHR fits better.` },
      ]}
      related={relatedFor('/free-payroll-software')}
      closing={{ title: 'Run your next payroll for free.', text: 'Send us last month’s salary sheet and we will set up your workspace at no cost.', cta: { href: '/free-setup', label: 'Get free setup' } }}
    />
  );
}
