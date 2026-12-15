import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { SalarySlipMaker } from '@/components/marketing/calculators/salary-slip-maker';
import { pageDescription } from '@/lib/site/site';

export const metadata: Metadata = {
  title: 'Salary slip format: free salary slip maker (PDF)',
  description: pageDescription('/salary-slip-format'),
  alternates: { canonical: '/salary-slip-format' },
};

export default function SalarySlipFormatPage() {
  return (
    <SolutionPage
      nav="Salary slip format"
      title="Salary slip format."
      lead="Fill in one employee's pay and get a salary slip in the usual Indian format, with PF, ESI and professional tax worked out. Print it or save it as a PDF."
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
        { title: 'Payslips for everyone, every month', text: 'JantaHR runs payroll for the whole company and puts each employee\'s payslip PDF in their app. Leave and attendance are free for up to 20 employees; payroll is on paid plans.' },
      ]}
      faq={[
        { q: 'Is a salary slip mandatory in India?', a: 'Employers must give wage slips to employees under the labour codes, and banks, landlords and visa offices usually ask for the last three months\' slips.' },
        { q: 'Does a computer-generated salary slip need a signature?', a: 'A slip from a payroll system usually says it is computer-generated and carries no signature. Some banks still ask for a signed and stamped copy; print one and sign it.' },
        { q: 'Is anything I type here stored?', a: 'No. The slip is built in your browser and printed from it. Nothing is sent to JantaHR.' },
        { q: 'Who is responsible for these figures?', a: 'The employer. The deductions use the same rules as JantaHR\'s payroll, but have your chartered accountant check before you pay.' },
      ]}
      closing={{ title: 'Stop making payslips by hand.', text: 'Send us last month\'s salary sheet and we will set up JantaHR for your company for free.', cta: { href: '/free-setup', label: 'Get free setup' } }}
    />
  );
}
