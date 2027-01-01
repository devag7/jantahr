import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { relatedFor } from '@/components/marketing/related';
import { SalarySlipMaker } from '@/components/marketing/calculators/salary-slip-maker';
import { PLANS } from '@/lib/plans';
import { pageDescription } from '@/lib/site/site';

export const metadata: Metadata = {
  title: 'Free salary slip generator: Indian payslip format, PDF, no sign-up',
  description: pageDescription('/salary-slip-format'),
  alternates: { canonical: '/salary-slip-format' },
};

const free = PLANS.find((p) => p.key === 'FREE');
// read from the plan catalogue, so the page follows the Free plan's limits when they change
const costs = free?.freePayrollMax
  ? `Payroll and payslips are free for up to ${free.freePayrollMax} employees, and leave and attendance for up to ${free.maxEmployees}; larger teams use the Standard plan, with a free trial.`
  : `Leave and attendance are free for up to ${free?.maxEmployees ?? 20} employees; payroll is on the Standard plan, with a free trial.`;

export default function SalarySlipFormatPage() {
  return (
    <SolutionPage
      nav="Salary slip generator"
      title="Free salary slip generator."
      lead="Fill in one employee's pay and get a payslip in the usual Indian format, with PF, ESI, professional tax and TDS on it. Download it as a PDF. No sign-up, and nothing you type leaves your browser."
      primary={{ href: '/signup', label: 'Start free trial' }}
      secondary={{ href: '/payroll-software', label: 'See payroll software' }}
      tool={<SalarySlipMaker />}
      sections={[
        { title: 'What a salary slip shows', points: [
          'The company name and address, and the month the slip is for.',
          'The employee\'s name, ID, designation, and paid days out of the days in the month.',
          'Earnings: Basic and DA, house rent allowance, special and other allowances, and the gross total.',
          'Deductions: provident fund, ESI where it applies, professional tax and income tax (TDS).',
          'Net pay in figures and in words.',
        ] },
        { title: 'How the deductions are worked out', points: [
          'Earnings are paid for paid days: monthly amount × paid days ÷ days in the month.',
          'PF is 12% of Basic + DA, on wages up to the PF ceiling, with the labour codes\' 50% wage rule.',
          'ESI is 0.75% of gross pay when gross is ₹21,000 a month or less.',
          'Professional tax follows the state\'s slab. Type TDS from your own tax working.',
        ] },
        { title: 'How to download the slip as a PDF', points: [
          'Fill in the company, the employee and the month. Add PAN and UAN if you want them on the slip.',
          'Type the monthly Basic + DA, HRA and special allowance, and the paid days.',
          'Choose Download PDF or print, then pick Save as PDF as the printer. Only the slip is printed.',
        ] },
        { title: 'Payslips for everyone, every month', text: 'JantaHR runs payroll for the whole company and puts each employee\'s payslip PDF in their app, with PF, ESI, PT, LWF and TDS worked out and the EPF ECR file from the same run. ' + costs },
      ]}
      faq={[
        { q: 'Is a salary slip mandatory in India?', a: 'Employers must give wage slips to employees under the labour codes, and banks, landlords and visa offices usually ask for the last three months\' slips.' },
        { q: 'Does a computer-generated salary slip need a signature?', a: 'A slip from a payroll system usually says it is computer-generated and carries no signature. Some banks still ask for a signed and stamped copy; print one and sign it.' },
        { q: 'Do I need to sign up to make a salary slip?', a: 'No. The generator is free and works without an account. Sign up only if you want JantaHR to make every employee\'s payslip each month.' },
        { q: 'Is anything I type here stored?', a: 'No. The slip is built in your browser and printed from it. Nothing is sent to JantaHR.' },
        { q: 'Who is responsible for these figures?', a: 'The employer. The deductions use the same rules as JantaHR\'s payroll, but have your chartered accountant check before you pay.' },
      ]}
      related={relatedFor('/salary-slip-format')}
      closing={{ title: 'Stop making payslips by hand.', text: 'Send us last month\'s salary sheet and we will set up JantaHR for your company for free.', cta: { href: '/free-setup', label: 'Get free setup' } }}
    />
  );
}
