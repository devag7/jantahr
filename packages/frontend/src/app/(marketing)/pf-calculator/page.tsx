import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { relatedFor } from '@/components/marketing/related';
import { PfEsiCalculator } from '@/components/marketing/calculators/pf-esi-calculator';
import { ESI_WAGE_CEILING, PF_CEILING, PF_CEILING_FROM, esi, pf, rupees } from '@/lib/calculators/payroll-calc';

export const metadata: Metadata = {
  title: 'PF and ESI calculator: employee and employer contribution',
  description: `Work out PF and ESI for any salary: employee 12% PF, the employer's EPS and EPF split, EDLI, and 0.75% + 3.25% ESI. Uses the ${rupees(PF_CEILING)} PF ceiling and the labour codes' 50% wage rule.`,
  alternates: { canonical: '/pf-calculator' },
};

const atCeiling = pf(PF_CEILING);
const esiExample = esi(18000);

export default function PfCalculatorPage() {
  return (
    <SolutionPage
      nav="PF and ESI calculator"
      title="PF and ESI calculator."
      lead={`Enter basic pay and gross pay to see the employee's and the employer's PF and ESI for the month, on the ${rupees(PF_CEILING)} PF ceiling in force since ${PF_CEILING_FROM}.`}
      primary={{ href: '/signup', label: 'Start free trial' }}
      secondary={{ href: '/payroll-software', label: 'See payroll software' }}
      tool={<PfEsiCalculator />}
      toolSchema={{ path: '/pf-calculator', name: 'PF and ESI calculator' }}
      sections={[
        { title: 'How PF is worked out', points: [
          'The employee pays 12% of PF wages, deducted from salary.',
          'The employer also pays 12%: 8.33% goes to the pension scheme (EPS) and the rest to the employee\'s PF account.',
          'EPS is always on wages up to the ceiling, so it stops growing above it.',
          'The employer also pays 0.5% for EDLI insurance and 0.5% in admin charges.',
          `PF wages are usually capped at ${rupees(PF_CEILING)}; paying on full wages is a voluntary choice.`,
        ] },
        { title: 'How ESI is worked out', points: [
          `ESI applies when gross pay is ${rupees(ESI_WAGE_CEILING)} a month or less.`,
          'The employee pays 0.75% and the employer 3.25% of gross pay, each rounded up to the next rupee.',
          'Someone covered at the start of a contribution period (April to September, or October to March) stays covered until it ends, even after a raise.',
        ] },
        { title: 'The labour codes\' 50% rule', text: 'Since 21 November 2025, PF wages are basic pay plus DA. If allowances are more than half of total pay, the excess counts as wages too. The calculator adds that top-up for you and shows it.' },
        { title: 'Run it for everyone, every month', text: 'JantaHR works out PF, ESI, professional tax, LWF and TDS for every employee in each payroll run, and produces the EPF ECR file and the ESI contribution file to upload.' },
      ]}
      faq={[
        { q: `What is the PF contribution on a basic of ${rupees(PF_CEILING)}?`, a: `${rupees(atCeiling.employeeEpf)} from the employee and ${rupees(atCeiling.employerTotal)} from the employer, of which ${rupees(atCeiling.employerEps)} goes to EPS and ${rupees(atCeiling.employerEpf)} to the PF account. The employer also pays ${rupees(atCeiling.edli + atCeiling.adminCharges)} in EDLI and admin charges.` },
        { q: 'What is the PF wage ceiling now?', a: `${rupees(PF_CEILING)} a month, from ${PF_CEILING_FROM}. It was ₹15,000 from September 2014 until then.` },
        { q: `How much ESI is paid on a salary of ${rupees(18000)}?`, a: `${rupees(esiExample.employee)} from the employee and ${rupees(esiExample.employer)} from the employer, because gross pay is under the ${rupees(ESI_WAGE_CEILING)} ESI ceiling.` },
        { q: 'Who is responsible for these figures?', a: 'The employer. This calculator uses the same rules as JantaHR\'s payroll, which are open source, but have your chartered accountant check before you file or pay.' },
      ]}
      related={relatedFor('/pf-calculator')}
      closing={{ title: 'Stop calculating PF by hand.', text: 'Send us last month\'s salary sheet and we will set up JantaHR for your company for free.', cta: { href: '/free-setup', label: 'Get free setup' } }}
    />
  );
}
