import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { relatedFor } from '@/components/marketing/related';
import { SalaryCalculator } from '@/components/marketing/calculators/salary-calculator';
import { inHand, rupees } from '@/lib/calculators/payroll-calc';

export const metadata: Metadata = {
  title: 'In-hand salary calculator and salary structure format',
  description: 'Turn a CTC into monthly take-home pay: gross salary, PF, ESI, professional tax by state and income tax in the new or old regime, with every step shown.',
  alternates: { canonical: '/salary-calculator' },
};

const example = (ctc: number) => inHand({ ctc, basicShare: 0.5, pfCapped: true, gratuityInCtc: false, state: 'Karnataka', regime: 'NEW', other80C: 0 });
const ten = example(1000000);
const twelve = example(1200000);
const six = example(600000);
const sixHra = Math.round(six.basicMonthly * 0.4);
const sixOther = six.grossMonthly - six.basicMonthly - sixHra;
const taxLine = (t: number) => (t ? `${rupees(t)} of income tax for the year` : 'no income tax, because taxable income stays under ₹12 lakh');

export default function SalaryCalculatorPage() {
  return (
    <SolutionPage
      nav="Salary calculator"
      title="In-hand salary calculator."
      lead="Enter a CTC to see the monthly take-home pay after PF, ESI, professional tax and income tax, and what part of the CTC never reaches the bank account."
      primary={{ href: '/signup', label: 'Start free trial' }}
      secondary={{ href: '/pf-calculator', label: 'PF and ESI calculator' }}
      tool={<SalaryCalculator />}
      toolSchema={{ path: '/salary-calculator', name: 'In-hand salary calculator' }}
      sections={[
        { title: 'From CTC to gross pay', points: [
          'CTC is what the company spends on you in a year, not what you are paid.',
          'The employer\'s PF, and ESI where it applies, come out of the CTC first. Gratuity does too, if your offer letter counts it.',
          'What is left is gross pay: basic, DA and allowances.',
        ] },
        { title: 'From gross pay to take-home', points: [
          'Employee PF: 12% of PF wages, usually capped.',
          'Employee ESI: 0.75%, only when gross pay is ₹21,000 a month or less.',
          'Professional tax: set by the state, up to ₹2,500 a year.',
          'Income tax: spread over the year as monthly TDS.',
        ] },
        { title: `Salary structure format for a ${rupees(600000)} CTC`, text: 'A common Indian format, a month at a time, with basic at half of gross pay and HRA at 40% of basic. Companies set their own split, but basic plus DA below half of pay no longer lowers PF or gratuity under the labour codes.', points: [
          `Basic + DA: ${rupees(six.basicMonthly)}.`,
          `HRA: ${rupees(sixHra)}.`,
          `Special and other allowances: ${rupees(sixOther)}.`,
          `Gross pay: ${rupees(six.grossMonthly)}.`,
          `Employer contributions, the rest of the CTC: PF ${rupees(six.employerPfMonthly)}${six.employerEsiMonthly ? `, ESI ${rupees(six.employerEsiMonthly)}` : ''}.`,
          `Deductions: employee PF ${rupees(six.employeePfMonthly)}${six.employeeEsiMonthly ? `, ESI ${rupees(six.employeeEsiMonthly)}` : ''}, professional tax ${rupees(six.ptMonthly)} in Karnataka, income tax ${rupees(six.taxMonthly)}.`,
          `In-hand: ${rupees(six.inHandMonthly)} a month under the new regime.`,
        ] },
        { title: 'New or old regime', text: 'The new regime has lower rates, a ₹75,000 standard deduction and no tax up to ₹12 lakh of taxable income, but few deductions. The old regime allows 80C, HRA and other deductions with a ₹50,000 standard deduction. Try both with your figures.' },
        { title: 'Payslips that match', text: 'JantaHR runs this for every employee each month and sends the payslip to their phone, with tax declarations and proofs collected in the same app.' },
      ]}
      faq={[
        { q: 'What is the in-hand salary for a CTC of ₹10 lakh?', a: `About ${rupees(ten.inHandMonthly)} a month in Bengaluru under the new regime, with basic at half of gross pay and PF on the capped wage. Gross pay is ${rupees(ten.grossMonthly)} a month, with ${taxLine(ten.taxAnnual)}.` },
        { q: 'What is the in-hand salary for a CTC of ₹12 lakh?', a: `About ${rupees(twelve.inHandMonthly)} a month on the same assumptions, with ${taxLine(twelve.taxAnnual)}.` },
        { q: 'What is the salary structure format in India?', a: 'Earnings first (basic and DA, HRA, special and other allowances, adding up to gross pay), then the employer\'s PF, ESI and any gratuity that make up the CTC, then the employee\'s deductions (PF, ESI, professional tax and TDS) and the in-hand amount. The example above shows it for a ₹6 lakh CTC.' },
        { q: 'Why is my take-home lower than CTC divided by 12?', a: 'Because the CTC includes the employer\'s PF (and sometimes gratuity), which you do not receive each month, and because your own PF, professional tax and income tax are deducted from gross pay.' },
        { q: 'How accurate is this?', a: 'It uses the same rules as JantaHR\'s payroll, for an employee under 60 with no other income. Bonuses, variable pay, reimbursements, HRA exemption and other income change the result.' },
      ]}
      related={relatedFor('/salary-calculator')}
      closing={{ title: 'Give every employee a clear payslip.', text: 'JantaHR runs payroll with PF, ESI, professional tax and TDS for companies of 10 to 200 people. We set it up for you free.', cta: { href: '/free-setup', label: 'Get free setup' } }}
    />
  );
}
