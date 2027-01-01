import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { relatedFor } from '@/components/marketing/related';
import { KREDILY, KREDILY_CHECKED } from '@/components/marketing/rivals.constants';
import { PLANS, TRIAL_DAYS } from '@/lib/plans';
import { pageDescription } from '@/lib/site/site';

export const metadata: Metadata = {
  title: 'Kredily alternative for Indian companies',
  description: pageDescription('/kredily-alternative'),
  alternates: { canonical: '/kredily-alternative' },
};

const free = PLANS.find((p) => p.key === 'FREE');
const standard = PLANS.find((p) => p.key === 'STANDARD');
const rupees = (n: number) => (n === 0 ? 'free' : `₹${n.toLocaleString('en-IN')}`);
const kredilyMonth = (n: number, perEmployee: number) => Math.max(n, KREDILY.minSeats) * perEmployee;
const jantaMonth = (n: number, cycle: 'MONTHLY' | 'ANNUAL') => free?.freePayrollMax && n <= free.freePayrollMax ? 0 : standard?.pricePaise ? (standard.pricePaise[cycle] * Math.max(n, standard.minSeats)) / 100 : 0;
const jantaLine = (n: number) => {
  const monthly = jantaMonth(n, 'MONTHLY');
  return monthly === 0 ? 'JantaHR free' : `JantaHR Standard ${rupees(monthly)} billed monthly (${rupees(jantaMonth(n, 'ANNUAL'))} billed yearly)`;
};

const HEADCOUNTS = [10, 25, 50, 100];

export default function KredilyAlternativePage() {
  const freeLimit = free?.maxEmployees ?? 20;
  const payrollLimit = free?.freePayrollMax;
  return (
    <SolutionPage
      nav="Kredily alternative"
      title="A Kredily alternative you can read, run yourself, or use in the cloud."
      lead="Open-source HR and payroll for Indian companies, with PF, ESI, PT, LWF and TDS, statutory files, leave and attendance, every price on the page, and free setup."
      primary={{ href: '/signup', label: 'Start free trial' }}
      secondary={{ href: '/free-setup', label: 'Get free setup' }}
      sections={[
        {
          title: 'What each costs a month',
          text: `Before GST. Kredily figures are from its pricing page on ${KREDILY_CHECKED}: Free Forever at ₹0, then ₹${KREDILY.perEmployee.PAYROLL_OS}, ₹${KREDILY.perEmployee.PRO} and ₹${KREDILY.perEmployee.ENTERPRISE} per employee a month on Bharat Payroll OS, Pro and Enterprise, each with a minimum of ${KREDILY.minSeats} employees.`,
          points: HEADCOUNTS.map((n) => `${n} employees: ${jantaLine(n)}; Kredily Free Forever ₹0, Bharat Payroll OS ${rupees(kredilyMonth(n, KREDILY.perEmployee.PAYROLL_OS))}, Pro ${rupees(kredilyMonth(n, KREDILY.perEmployee.PRO))}.`),
        },
        {
          title: 'Where Kredily is the better choice',
          points: [
            `Kredily’s Free Forever plan lists payroll with PF, ESI, PT and TDS calculation for unlimited employees. ${payrollLimit ? `JantaHR’s Free plan covers payroll for up to ${payrollLimit} employees, so if you have more than ${payrollLimit} and need only the monthly calculation, Kredily costs less.` : 'JantaHR’s Free plan has no payroll, so if you need only the monthly calculation, Kredily costs less.'}`,
            'Kredily’s paid plans pay salaries out through ICICI Bank and NEFT. JantaHR gives you a bank advice file to upload to your bank instead.',
            'Kredily’s employee app is on Android and iOS. JantaHR’s app is on Android; on an iPhone, employees use JantaHR in the browser.',
            'Kredily also offers modules JantaHR does not have, such as face-recognition attendance, background checks and insurance.',
          ],
        },
        {
          title: 'Where JantaHR is different',
          points: [
            payrollLimit ? `Free statutory files for small teams: up to ${payrollLimit} employees, JantaHR’s Free plan includes the PF ECR, ESI and PT files and Form 24Q, not only the calculation. On Kredily, PF and ESI challans and Form 16 are listed on paid plans.` : 'Statutory files (the PF ECR, ESI and PT files and Form 24Q) come with payroll on Standard.',
            `Geo-fenced check-in with an optional selfie is on JantaHR’s Free plan for up to ${freeLimit} employees. Kredily lists selfie and GPS attendance from its Pro plan.`,
            'Open source under AGPL-3.0: the code is public, so you can read how every deduction is worked out.',
            'Self-hostable: run the same product on your own servers with Docker and Supabase, free, with every feature and no employee limit.',
            `A lower minimum: JantaHR Standard bills for at least ${standard?.minSeats ?? 10} employees, Kredily’s paid plans for at least ${KREDILY.minSeats}, so a small team pays for its own headcount.`,
            'Both store data in India. JantaHR Cloud runs on Supabase in Mumbai.',
          ],
        },
        {
          title: 'Moving from Kredily',
          text: `Send us your employee and salary export and we set up your workspace for free. Every feature is open for ${TRIAL_DAYS} days with no card, so you can run one month on both and compare the payslips.`,
        },
      ]}
      faq={[
        { q: 'Is JantaHR made by Kredily?', a: 'No. JantaHR is an independent product. Kredily is named here only to compare what its own pages publish.' },
        { q: 'Is Kredily cheaper than JantaHR?', a: `For payroll calculation alone, often yes: Kredily’s Free Forever plan lists it for unlimited employees, subject to an active usage policy. ${payrollLimit ? `JantaHR is free for payroll up to ${payrollLimit} employees, including the statutory files, and Standard covers larger teams.` : 'JantaHR’s payroll starts on Standard.'} Once you need challans, Form 16 or salary payouts on Kredily, its paid plans start at ${KREDILY.minSeats} employees.` },
        { q: 'Can I host JantaHR myself?', a: 'Yes. The self-hosted edition is free under AGPL-3.0, with every feature and no employee limit. Kredily does not say on its pages that it can be self-hosted.' },
        { q: 'Are these prices current?', a: `JantaHR prices come from our own plans. Kredily prices were read from its pricing page on ${KREDILY_CHECKED} and may have changed since.` },
      ]}
      related={relatedFor('/kredily-alternative')}
      closing={{ title: 'Run one month on both.', text: 'Send us last month’s salary sheet and we will set up your workspace for free.', cta: { href: '/free-setup', label: 'Get free setup' } }}
    />
  );
}
