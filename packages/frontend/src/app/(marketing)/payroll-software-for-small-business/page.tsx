import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { relatedFor } from '@/components/marketing/related';
import { PLANS, TRIAL_DAYS } from '@/lib/plans';
import { pageDescription } from '@/lib/site/site';
import { GREYTHR, GREYTHR_CHECKED, KREDILY, KREDILY_CHECKED, RAZORPAYX, RAZORPAYX_CHECKED, ZOHO, ZOHO_CHECKED } from '@/components/marketing/rivals.constants';

// 'payroll software for small business' and 'hr software for small business' carry buyer intent at low difficulty in India,
// and page 1 is mostly vendor lists without prices side by side (OpenSEO, 28 Dec 2026).
export const metadata: Metadata = {
  title: 'Payroll software price in India for small business: 6 tools compared',
  description: pageDescription('/payroll-software-for-small-business'),
  alternates: { canonical: '/payroll-software-for-small-business' },
};

const free = PLANS.find((p) => p.key === 'FREE');
const standard = PLANS.find((p) => p.key === 'STANDARD');
const freePayroll = free?.freePayrollMax ?? 0;
const freeLimit = free?.maxEmployees ?? 20;
const rupees = (n: number) => (n === 0 ? '₹0' : `₹${n.toLocaleString('en-IN')}`);

const janta = (n: number) => (n <= freePayroll ? 0 : standard?.pricePaise ? (standard.pricePaise.MONTHLY * Math.max(n, standard.minSeats)) / 100 : 0);
const greythr = (n: number) => GREYTHR.base + Math.max(0, n - GREYTHR.included) * GREYTHR.extra;
const zoho = (n: number) => (n <= ZOHO.freeUpTo ? 0 : ZOHO.base.MONTHLY + Math.max(0, n - ZOHO.included) * ZOHO.extra.MONTHLY);
const kredilyPaid = (n: number) => Math.max(n, KREDILY.minSeats) * KREDILY.perEmployee.PAYROLL_OS;
const razorpay = (n: number) => (n <= RAZORPAYX.prime.maxEmployees ? RAZORPAYX.prime.base : RAZORPAYX.elite.base + Math.max(0, n - RAZORPAYX.elite.included) * RAZORPAYX.extra);
const sizes = [10, 25, 50];
const row = (f: (n: number) => number) => sizes.map((n) => `${rupees(f(n))} for ${n}`).join(', ');

export default function PayrollSmallBusinessPage() {
  return (
    <SolutionPage
      nav="Payroll software for small business"
      title="Payroll software for small business in India."
      lead={`What six payroll products cost a small Indian company at 10, 25 and 50 employees, from each vendor's own pricing page, and which one suits which company. JantaHR is one of them: payroll is free for up to ${freePayroll} employees.`}
      primary={{ href: '/signup', label: 'Start free trial' }}
      secondary={{ href: '/free-setup', label: 'Get free setup' }}
      sections={[
        { title: 'Monthly cost at 10, 25 and 50 employees', text: 'Billed monthly, before GST unless the vendor does not say, from each pricing page on the date shown. Annual billing is cheaper on JantaHR and Zoho Payroll.', points: [
          `JantaHR: ${row(janta)}. Payroll, PF, ESI, PT and TDS with leave and attendance included.`,
          `Zoho Payroll Standard: ${row(zoho)}. Leave and attendance need Premium (${ZOHO_CHECKED}).`,
          `Kredily: a Free Forever plan, subject to an active usage policy; paid Bharat Payroll OS is ${row(kredilyPaid)} (${KREDILY_CHECKED}).`,
          `greytHR Essential: ${row(greythr)}, a flat fee up to ${GREYTHR.included} employees (${GREYTHR_CHECKED}).`,
          `RazorpayX Payroll: ${row(razorpay)}. Prime covers up to ${RAZORPAYX.prime.maxEmployees} employees, Elite up to ${RAZORPAYX.elite.maxEmployees}; the page does not say whether GST is extra (${RAZORPAYX_CHECKED}).`,
          'Keka: quote on request, so no figure here.',
        ], link: { href: '/hrms-software', label: 'HRMS prices for 25 employees' } },
        { title: 'Which one fits', points: [
          `Up to ${freePayroll} employees: JantaHR and Zoho Payroll both run payroll free. JantaHR adds leave and attendance free for up to ${freeLimit}; on Zoho those need Premium.`,
          'Want to pay nothing at any size: Kredily\'s Free Forever plan is the one to try first, as long as its usage policy fits you.',
          'Paying salaries from the same dashboard as your business bank: RazorpayX Payroll, if you already bank with Razorpay.',
          'A large team on a flat fee: greytHR\'s fee does not change between 1 and 50 employees, so it gets cheaper per head as you grow.',
          'Want per-employee pricing, open-source code and a free setup: JantaHR.',
        ] },
        { title: 'What small-business payroll must do in India', points: [
          'Work out PF on the ₹25,000 wage ceiling and ESI for staff earning up to ₹21,000 a month.',
          'Apply the labour codes\' 50% wage rule to PF, gratuity and final settlements.',
          'Deduct professional tax by state and TDS under the new or old regime.',
          'Produce payslips, the EPF ECR file and the bank transfer file every month.',
          'Remind you of PF, ESI and TDS due dates, and settle exits within 2 working days.',
        ] },
        { title: 'How JantaHR handles it', text: `One payroll run reads approved leave and attendance, works out PF, ESI, PT, LWF and TDS, and produces payslips, the ECR file and bank advice. Start with ${TRIAL_DAYS} days of every Professional feature and no card, or send last month's salary sheet and we set your company up for free. The code is open source if you would rather host it yourself.` },
      ]}
      faq={[
        { q: 'What is the best payroll software for a small business in India?', a: `It depends on size and budget. Under ${freePayroll + 1} employees, JantaHR and Zoho Payroll run payroll free. Kredily has a free plan at any size. greytHR charges one flat fee up to ${GREYTHR.included} employees. JantaHR charges per employee and includes leave and attendance. Compare the monthly prices above for your headcount.` },
        { q: 'Is there free payroll software in India?', a: `Yes. JantaHR's Free plan includes payroll for up to ${freePayroll} employees, Zoho Payroll is free for up to ${ZOHO.freeUpTo}, and Kredily has a Free Forever plan subject to its usage policy.` },
        { q: 'How much does payroll software cost in India?', a: `For a small company, from nothing to a few thousand rupees a month, before GST. Free plans: JantaHR up to ${freePayroll} employees, Zoho Payroll up to ${ZOHO.freeUpTo}, and Kredily subject to its usage policy. Per employee: JantaHR ${standard?.pricePaise ? rupees(standard.pricePaise.MONTHLY / 100) : ''} a month and Kredily from ${rupees(KREDILY.perEmployee.PAYROLL_OS)} with a ${KREDILY.minSeats}-employee minimum. Flat fees: Zoho Payroll ${rupees(ZOHO.base.MONTHLY)} for ${ZOHO.included} employees, greytHR ${rupees(GREYTHR.base)} for ${GREYTHR.included}, and RazorpayX ${rupees(RAZORPAYX.prime.base)} for up to ${RAZORPAYX.prime.maxEmployees}.` },
        { q: `How much does payroll software cost for 25 employees?`, a: `From the pricing pages above, billed monthly: JantaHR ${rupees(janta(25))}, Zoho Payroll ${rupees(zoho(25))}, Kredily ${rupees(kredilyPaid(25))} on its paid plan, greytHR ${rupees(greythr(25))} and RazorpayX ${rupees(razorpay(25))}.` },
        { q: 'Does payroll software file PF and ESI returns?', a: 'Most work out the contributions and prepare the files. JantaHR prepares the EPF ECR and ESI files; you upload them and pay the challans on the EPFO and ESIC portals.' },
        { q: 'Are these prices up to date?', a: 'Each figure is from the vendor\'s own pricing page on the date given next to it. Vendors change prices, so check their page before you buy.' },
      ]}
      related={relatedFor('/payroll-software-for-small-business')}
      closing={{ title: 'Run your next payroll on JantaHR.', text: 'Send us last month\'s salary sheet and we will set it up for your company at no cost.', cta: { href: '/free-setup', label: 'Get free setup' } }}
    />
  );
}
