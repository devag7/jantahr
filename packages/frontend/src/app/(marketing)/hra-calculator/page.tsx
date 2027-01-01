import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { relatedFor } from '@/components/marketing/related';
import { HraCalculator } from '@/components/marketing/calculators/hra-calculator';
import { HRA_METROS_FROM_2026, hraExemption, rupees } from '@/lib/calculators/payroll-calc';
import { pageDescription } from '@/lib/site/site';

export const metadata: Metadata = {
  title: 'HRA calculator: exemption for 2026-27 with the new metro cities',
  description: pageDescription('/hra-calculator'),
  alternates: { canonical: '/hra-calculator' },
};

const metros = HRA_METROS_FROM_2026.join(', ');
const example = hraExemption(20000 * 12, 40000 * 12, 18000 * 12, true);
const exampleOther = hraExemption(20000 * 12, 40000 * 12, 18000 * 12, false);

export default function HraCalculatorPage() {
  return (
    <SolutionPage
      nav="HRA calculator"
      title="HRA calculator."
      lead="Enter basic pay, the HRA you get and the rent you pay to see how much HRA is exempt from tax this year and how much is taxed, under the old tax regime."
      primary={{ href: '/signup', label: 'Start free trial' }}
      secondary={{ href: '/salary-calculator', label: 'In-hand salary calculator' }}
      tool={<HraCalculator />}
      toolSchema={{ path: '/hra-calculator', name: 'HRA calculator' }}
      sections={[
        { title: 'How the HRA exemption is worked out', points: [
          'The exemption is the lowest of three amounts for the year.',
          'The HRA your employer actually paid you.',
          'The rent you paid, minus 10% of your basic pay and DA.',
          '50% of basic pay and DA if you live in a metro city, or 40% anywhere else.',
          'Whatever HRA is left over is added to your taxable salary.',
        ] },
        { title: 'Eight metro cities from tax year 2026-27', text: `The Income-tax Rules, 2026 added Bengaluru, Hyderabad, Pune and Ahmedabad to the four older metros, so the 50% limit now applies in ${metros}.` },
        { title: 'Old regime only', text: 'HRA is exempt only if you choose the old tax regime. Under the new regime, the default, all HRA is taxed, so compare both before you choose.' },
        { title: 'Let payroll do it every month', text: 'JantaHR uses each employee\'s rent declaration, regime and city to work out the HRA exemption in the monthly TDS projection, and employees compare the old and new regimes before they submit.' },
      ]}
      faq={[
        { q: `How much HRA is exempt on a basic of ${rupees(40000)}, HRA of ${rupees(20000)} and rent of ${rupees(18000)} a month?`, a: `${rupees(example.exempt)} a year in a metro city and ${rupees(exampleOther.exempt)} elsewhere. In both cases the limit that applies is rent minus 10% of basic, ${rupees(example.limits.rentOverTenPercent)} a year.` },
        { q: 'Is Bengaluru a metro city for HRA?', a: 'Yes, from tax year 2026-27, along with Hyderabad, Pune and Ahmedabad. Before that only Delhi, Mumbai, Kolkata and Chennai counted.' },
        { q: 'Can I claim HRA under the new tax regime?', a: 'No. The new regime gives no HRA exemption. If you have no other deductions, the new regime can still come out lower, so work out both.' },
        { q: 'What if I live in my own house?', a: 'If you pay no rent, none of your HRA is exempt and all of it is taxed.' },
        { q: 'Who is responsible for these figures?', a: 'You and your employer. This calculator uses the same rule as JantaHR\'s payroll, which is open source, but check with your chartered accountant before you file.' },
      ]}
      related={relatedFor('/hra-calculator')}
      closing={{ title: 'Run payroll and TDS without spreadsheets.', text: 'Send us last month\'s salary sheet and we will set up JantaHR for your company for free.', cta: { href: '/free-setup', label: 'Get free setup' } }}
    />
  );
}
