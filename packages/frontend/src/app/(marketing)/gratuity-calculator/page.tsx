import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { relatedFor } from '@/components/marketing/related';
import { GratuityCalculator } from '@/components/marketing/calculators/gratuity-calculator';
import { GRATUITY_CAP, gratuity, rupees } from '@/lib/calculators/payroll-calc';
import { pageDescription } from '@/lib/site/site';

export const metadata: Metadata = {
  title: 'Gratuity calculator: new labour code rules',
  description: pageDescription('/gratuity-calculator'),
  alternates: { canonical: '/gratuity-calculator' },
};

const tenYears = gratuity(30000, 30000, 10);
const fiveYears = gratuity(50000, 50000, 5);
const fixedTwo = gratuity(25000, 25000, 2, true);
const sevenEight = gratuity(30000, 30000, 7 + 8 / 12);

export default function GratuityCalculatorPage() {
  return (
    <SolutionPage
      nav="Gratuity calculator"
      title="Gratuity calculator."
      lead="Enter last drawn pay and years of service to see the gratuity due, with the labour codes' 50% wage rule and the one-year rule for fixed-term staff."
      primary={{ href: '/signup', label: 'Start free trial' }}
      secondary={{ href: '/payroll-software', label: 'See payroll software' }}
      tool={<GratuityCalculator />}
      toolSchema={{ path: '/gratuity-calculator', name: 'Gratuity calculator' }}
      sections={[
        { title: 'How gratuity is worked out', points: [
          'Gratuity = 15 × last drawn wages × completed years of service ÷ 26.',
          'Wages are Basic + DA for the last month worked.',
          'More than 6 months in the last year counts as a full year: 7 years 8 months counts as 8.',
          `The amount is capped at ${rupees(GRATUITY_CAP)}.`,
        ] },
        { title: 'Who qualifies', points: [
          'Permanent employees after 5 years of continuous service. The 5th year counts once 240 days are worked in it (190 days where the establishment works fewer than six days a week), so in practice from 4 years and 240 days.',
          'Fixed-term employees after 1 year, on the same formula, in proportion to the years served.',
          'The service rule does not apply on death or disablement.',
          'The employer pays within 30 days of the gratuity becoming due.',
        ] },
        { title: 'The labour codes\' 50% rule', text: 'Since 21 November 2025, if allowances are more than half of total pay, the excess counts as wages for gratuity. The calculator adds that top-up for you and shows it, so low-basic salary structures no longer shrink gratuity.' },
        { title: 'Settle it with the full and final', text: 'JantaHR works out gratuity, leave encashment and notice pay in the full and final settlement, sets the 30-day due date on the compliance calendar, and books a monthly gratuity provision in each payroll run.' },
      ]}
      faq={[
        { q: `What is the gratuity for ${rupees(30000)} basic and 10 years of service?`, a: `${rupees(tenYears.amount)}: 15 × ${rupees(30000)} × 10 ÷ 26.` },
        { q: `What is the gratuity for ${rupees(50000)} basic after 5 years?`, a: `${rupees(fiveYears.amount)}: 15 × ${rupees(50000)} × 5 ÷ 26.` },
        { q: 'Does 7 years and 8 months count as 8 years?', a: `Yes. More than 6 months in the last year counts as a full year, so on ${rupees(30000)} basic it is ${rupees(sevenEight.amount)}.` },
        { q: 'Do fixed-term employees get gratuity after 1 year?', a: `Yes, under the Code on Social Security from 21 November 2025. On ${rupees(25000)} basic, 2 years of a fixed-term contract gives ${rupees(fixedTwo.amount)}.` },
        { q: 'Is gratuity 4.81% of basic?', a: '4.81% is 15 ÷ 26 ÷ 12: the monthly provision an employer sets aside for each year of service. The amount actually paid uses the formula above.' },
        { q: 'Who is responsible for these figures?', a: 'The employer. This calculator uses the same rule as JantaHR\'s payroll, which is open source, but have your chartered accountant check before you pay.' },
      ]}
      related={relatedFor('/gratuity-calculator')}
      closing={{ title: 'Settle exits without a spreadsheet.', text: 'Send us last month\'s salary sheet and we will set up JantaHR for your company for free.', cta: { href: '/free-setup', label: 'Get free setup' } }}
    />
  );
}
