import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { relatedFor } from '@/components/marketing/related';
import { FnfCalculator } from '@/components/marketing/calculators/fnf-calculator';
import { fullAndFinal, rupees } from '@/lib/calculators/payroll-calc';
import { pageDescription } from '@/lib/site/site';

// 'full and final settlement' and its calculator searches are low-competition employer searches in India (OpenSEO, Dec 2026).
export const metadata: Metadata = {
  title: 'Full and final settlement calculator (FnF) for India',
  description: pageDescription('/full-and-final-settlement-calculator'),
  alternates: { canonical: '/full-and-final-settlement-calculator' },
};

const base = { basicDa: 25000, gross: 45000, daysInMonth: 31, fixedTerm: false, otherDues: 0, otherRecoveries: 0 };
const example = fullAndFinal({ ...base, unpaidDays: 12, encashableLeaveDays: 10, yearsOfService: 5.25, noticeShortfallDays: 0 });
const shortNotice = fullAndFinal({ ...base, unpaidDays: 12, encashableLeaveDays: 10, yearsOfService: 2, noticeShortfallDays: 15 });
const lowBasic = fullAndFinal({ basicDa: 15000, gross: 45000, daysInMonth: 30, unpaidDays: 0, encashableLeaveDays: 10, yearsOfService: 6, fixedTerm: false, noticeShortfallDays: 0, otherDues: 0, otherRecoveries: 0 });

export default function FnfCalculatorPage() {
  return (
    <SolutionPage
      nav="Full and final settlement calculator"
      title="Full and final settlement calculator."
      lead="Work out what a leaving employee is owed: salary for the days worked, leave encashment, gratuity and bonus, less notice pay and loans. It uses the labour codes' 50% wage rule and the 2-working-day deadline."
      primary={{ href: '/signup', label: 'Start free trial' }}
      secondary={{ href: '/gratuity-calculator', label: 'Gratuity calculator' }}
      tool={<FnfCalculator />}
      toolSchema={{ path: '/full-and-final-settlement-calculator', name: 'Full and final settlement calculator' }}
      sections={[
        { title: 'What goes into a full and final settlement', points: [
          'Salary for days worked in the last month that payroll has not paid yet.',
          'Leave encashment: encashable leave days × wages ÷ 30.',
          'Gratuity, if the employee qualifies: 15 × wages × years ÷ 26.',
          'Bonus, reimbursements and any other dues still owed.',
          'Less notice pay for notice days not served (gross ÷ 30 a day), loans and other recoveries.',
        ] },
        { title: 'Who gets gratuity', points: [
          'Permanent staff: after 5 years of continuous service. The 5th year counts once the employee has worked 240 days in it (190 days where the establishment works fewer than six days a week), so in practice from 4 years and 240 days.',
          'Fixed-term staff: after 1 year of continuous service, worked out in proportion to the years served.',
          'On death or disablement: no minimum service.',
          'Part years: more than 6 months counts as a full year, so 7 years and 7 months counts as 8; 7 years and 5 months counts as 7.',
          'Days on paid leave, maternity leave (up to 26 weeks), lay-off and work-injury absence count as days worked. Sickness, strikes and absence without leave do not break service unless the standing orders formally treat that absence as a break.',
        ] },
        { title: 'Which wages to use', text: 'Since 21 November 2025 the labour codes treat allowances above half of total pay as wages. So leave encashment and gratuity use Basic + DA, topped up to 50% of gross if the salary structure keeps basic low. The calculator applies that top-up for you.' },
        { title: 'When it must be paid', points: [
          'Final wages: within 2 working days of the last working day (Code on Wages, section 17(2)).',
          'Gratuity: within 30 days of becoming payable.',
          'PF, ESI and TDS on the final salary still go in that month\'s returns.',
          'Give the employee a settlement statement with each line, and a relieving letter.',
        ] },
        { title: 'Do it in payroll, not a spreadsheet', text: 'In JantaHR you approve the resignation, and the F&F screen pulls the last salary, the leave balance, years of service, notice served and open loans for that employee. It puts the 2-day and 30-day deadlines on the compliance calendar and records the gratuity when you settle.' },
      ]}
      faq={[
        { q: 'How is full and final settlement calculated?', a: 'Add the unpaid salary for days worked, leave encashment, gratuity and any bonus, then subtract notice pay for days not served, loans and other recoveries. The calculator above shows each line.' },
        { q: `What is the F&F for ${rupees(25000)} basic, ${rupees(45000)} gross and 5 years 3 months of service?`, a: `With 12 unpaid days in a 31-day month and 10 days of leave to encash: ${rupees(example.unpaidSalary)} salary + ${rupees(example.leaveEncashment)} leave encashment + ${rupees(example.gratuity.amount)} gratuity = ${rupees(example.net)}, before tax on the salary part.` },
        { q: 'What if the employee leaves without serving full notice?', a: `The employer may recover gross ÷ 30 for each day not served, if the appointment letter says so. On ${rupees(45000)} gross, 15 days short is ${rupees(shortNotice.noticeRecovery)}.` },
        { q: 'Does a low basic salary reduce leave encashment and gratuity?', a: `Not any more. With ${rupees(15000)} basic in ${rupees(45000)} gross, wages are topped up to ${rupees(22500)}, so 10 days of leave encash at ${rupees(lowBasic.leaveEncashment)}, not ${rupees(5000)}.` },
        { q: 'What is the time limit for full and final settlement?', a: 'Final wages are due within 2 working days of the last working day under the Code on Wages. Gratuity is due within 30 days. Many companies still take 30 to 45 days, which the codes no longer allow for wages.' },
        { q: 'Is full and final settlement taxable?', a: 'Salary, notice pay and bonus are taxed as salary. Leave encashment on leaving is exempt up to ₹25 lakh for non-government employees, and gratuity up to ₹20 lakh. Check the exact figures with your chartered accountant.' },
        { q: 'Who is responsible for these figures?', a: 'The employer. This calculator uses the same rules as JantaHR\'s F&F screen, which is open source, but have your chartered accountant check before you pay.' },
      ]}
      related={relatedFor('/full-and-final-settlement-calculator')}
      closing={{ title: 'Settle exits in two days, not two months.', text: 'Send us last month\'s salary sheet and we will set up JantaHR for your company for free.', cta: { href: '/free-setup', label: 'Get free setup' } }}
    />
  );
}
