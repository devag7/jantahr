import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { relatedFor } from '@/components/marketing/related';
import { DEMO_CLIPS } from '@/components/marketing/demo-video.constants';
import { FAQ } from '@/components/marketing/faq.constants';
import { RULES_CURRENT_TO } from '@/components/marketing/landing.constants';
import { PLANS, TRIAL_DAYS, formatRupees } from '@/lib/plans';

export const metadata: Metadata = {
  title: 'Payroll software for India',
  description: 'Monthly payroll with PF, ESI, TDS, professional tax and LWF worked out for you, payslips and bank advice from the same run, and every due date on one calendar.',
  alternates: { canonical: '/payroll-software' },
};

const standard = PLANS.find((p) => p.key === 'STANDARD');
const freePayrollMax = PLANS.find((p) => p.key === 'FREE')?.freePayrollMax;
const price = standard?.pricePaise ? `${formatRupees(standard.pricePaise.MONTHLY)} per employee a month, or ${formatRupees(standard.pricePaise.ANNUAL)} billed yearly` : 'per employee a month';

export default function PayrollSoftwarePage() {
  return (
    <SolutionPage
      nav="Payroll software"
      title="Payroll software for Indian companies."
      lead="PF, ESI, TDS, professional tax and labour welfare fund worked out every month, payslips and bank advice from the same run, and every due date on one calendar."
      primary={{ href: '/signup', label: 'Start free trial' }}
      secondary={{ href: '/free-setup', label: 'Get free setup' }}
      sections={[
        { title: 'Statutory deductions, calculated', points: [
          'EPF on the ₹25,000 wage ceiling, and ESI where it applies.',
          'TDS on salary under the Income-tax Act 2025, in the old or new regime each employee chooses.',
          'Professional tax by state, including the half-yearly rules of Tamil Nadu and Kerala.',
          'Labour welfare fund, and wages under the labour codes’ 50% rule.',
          `Rules current to ${RULES_CURRENT_TO}.`,
        ], video: DEMO_CLIPS.deductions },
        { title: 'The monthly run', points: [
          'Proration and loss of pay from leave and attendance.',
          'Arrears, loans and salary advances.',
          'Generate, review and approve the run before anyone is paid.',
          'Payslips for every employee and a bank advice for the transfer.',
        ] },
        { title: 'Files for filing', points: [
          'The EPF ECR file and the ESI contribution file.',
          'Professional tax and labour welfare fund registers.',
          'Salary certificates and the quarterly TDS extract.',
          'MIS reports and a custom report builder on the Professional plan.',
        ] },
        { title: 'Every deadline on one calendar', text: 'Salary and TDS by the 7th, EPF and ESI by the 15th, quarterly returns, bonus and final settlements, each ticked off with its challan number.', video: DEMO_CLIPS.deadlines },
        { title: 'Employees serve themselves', text: 'Employees see their payslips, submit tax declarations and proofs, apply for leave and check in from their phone or the web, so HR answers fewer of the same questions.' },
        { title: 'What it costs', text: `${freePayrollMax ? `Payroll is free for up to ${freePayrollMax} employees. Larger teams` : 'Payroll'} ${freePayrollMax ? 'use' : 'is on'} the Standard plan at ${price}, for at least ${standard?.minSeats ?? 10} seats. The first ${TRIAL_DAYS} days include every Professional feature with no card needed, and we set the workspace up for you free.` },
      ]}
      faq={[
        ...FAQ.slice(0, 3),
        { q: 'Who is responsible for the figures?', a: 'You are, as the employer. JantaHR keeps its rules current with central and state notifications, and every rule is open source, but have your chartered accountant review the outputs before you file or pay.' },
      ]}
      related={relatedFor('/payroll-software')}
      closing={{ title: 'Run next month’s payroll here.', text: 'Send us last month’s salary sheet and we will set up your workspace for free.', cta: { href: '/free-setup', label: 'Get free setup' } }}
    />
  );
}
