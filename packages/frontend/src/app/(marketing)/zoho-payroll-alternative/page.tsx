import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { PLANS, TRIAL_DAYS } from '@/lib/plans';
import { pageDescription } from '@/lib/site/site';

export const metadata: Metadata = {
  title: 'Zoho Payroll alternative for Indian companies',
  description: pageDescription('/zoho-payroll-alternative'),
  alternates: { canonical: '/zoho-payroll-alternative' },
};

/**
 * Zoho Payroll's India prices as its own pricing page showed them on ZOHO_CHECKED (https://www.zoho.com/in/payroll/pricing):
 * Free for up to 10 employees (with EPF, ESI, PT, LWF and TDS); Standard ₹1,000 an organisation a month billed yearly
 * (₹1,250 monthly) for 25 employees, then ₹40 (₹50) per employee; leave and attendance management only on Premium,
 * ₹4,000 a month billed yearly (₹5,000 monthly) for 50 employees, then ₹80 (₹100) per employee. Prices before GST.
 * Re-check that page before changing any figure here, and update the date with it.
 */
const ZOHO_CHECKED = '19 December 2026';
const ZOHO = { freeUpTo: 10, base: { ANNUAL: 1000, MONTHLY: 1250 }, included: 25, extra: { ANNUAL: 40, MONTHLY: 50 } };
const ZOHO_PREMIUM = { base: { ANNUAL: 4000, MONTHLY: 5000 }, included: 50, extra: { ANNUAL: 80, MONTHLY: 100 } };

const free = PLANS.find((p) => p.key === 'FREE');
const standard = PLANS.find((p) => p.key === 'STANDARD');
const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const zohoMonth = (n: number, cycle: 'MONTHLY' | 'ANNUAL') => n <= ZOHO.freeUpTo ? 0 : ZOHO.base[cycle] + Math.max(0, n - ZOHO.included) * ZOHO.extra[cycle];
const zohoPremiumMonth = (n: number, cycle: 'MONTHLY' | 'ANNUAL') => ZOHO_PREMIUM.base[cycle] + Math.max(0, n - ZOHO_PREMIUM.included) * ZOHO_PREMIUM.extra[cycle];
const jantaMonth = (n: number, cycle: 'MONTHLY' | 'ANNUAL') => free?.freePayrollMax && n <= free.freePayrollMax ? 0 : standard?.pricePaise ? (standard.pricePaise[cycle] * Math.max(n, standard.minSeats)) / 100 : 0;

const HEADCOUNTS = [10, 25, 50, 100];

export default function ZohoPayrollAlternativePage() {
  const freeLimit = free?.maxEmployees ?? 20;
  return (
    <SolutionPage
      nav="Zoho Payroll alternative"
      title="A Zoho Payroll alternative with HR, leave and attendance in the same app."
      lead="Payroll with PF, ESI, TDS, professional tax and LWF, plus employee records, leave, geo-fenced attendance and self-service, in one product with one price per employee."
      primary={{ href: '/signup', label: 'Start free trial' }}
      secondary={{ href: '/free-setup', label: 'Get free setup' }}
      sections={[
        {
          title: 'What payroll costs each month',
          text: `JantaHR Standard against Zoho Payroll Standard, before GST, billed yearly. Zoho figures are from its India pricing page on ${ZOHO_CHECKED}.`,
          points: HEADCOUNTS.map((n) => `${n} employees: JantaHR ${jantaMonth(n, 'ANNUAL') === 0 ? 'free' : rupees(jantaMonth(n, 'ANNUAL'))}, Zoho Payroll ${zohoMonth(n, 'ANNUAL') === 0 ? 'free' : rupees(zohoMonth(n, 'ANNUAL'))}.`),
        },
        {
          title: 'Where Zoho Payroll costs less',
          text: free?.freePayrollMax ? `Up to ${Math.min(ZOHO.freeUpTo, free.freePayrollMax)} employees, payroll is free on both. At every larger headcount in the table, Zoho Payroll costs less for payroll alone. If payroll is all you need, Zoho Payroll is the cheaper choice.` : `For payroll alone, Zoho Payroll costs less than JantaHR at every headcount above, and it is free for up to ${ZOHO.freeUpTo} employees with PF, ESI, professional tax and TDS. JantaHR’s Free plan has no payroll. If payroll is all you need, Zoho Payroll is the cheaper choice.`,
        },
        {
          title: 'With leave and attendance as well',
          text: `Zoho Payroll includes leave and attendance management only on its Premium plan. Billed yearly, before GST, against JantaHR Standard, which includes both:`,
          points: HEADCOUNTS.map((n) => `${n} employees: JantaHR ${jantaMonth(n, 'ANNUAL') === 0 ? 'free' : rupees(jantaMonth(n, 'ANNUAL'))}, Zoho Payroll Premium ${rupees(zohoPremiumMonth(n, 'ANNUAL'))}.`),
        },
        {
          title: 'What JantaHR adds in the same price',
          points: [
            'Leave types, balances and approvals, with loss of pay flowing straight into payroll.',
            'Attendance with geo-fenced check-in from a phone, shifts and rosters.',
            'Employee records, documents, onboarding, exits and full and final settlement.',
            'Expenses and a helpdesk, so employees ask and claim in one place.',
            `HR, leave and attendance stay free for up to ${freeLimit} employees on the Free plan${free?.freePayrollMax ? `, and payroll for up to ${free.freePayrollMax}` : ''}.`,
          ],
        },
        {
          title: 'When this matters',
          text: 'On Zoho, leave and attendance come with Payroll Premium or with Zoho People, a separate product with its own plan. If you want payroll and day-to-day HR in one place with one bill, compare that total with one JantaHR plan for your headcount.',
        },
        {
          title: 'Moving from Zoho Payroll',
          text: `Send us your employee and salary export and we set up your workspace for free. Every feature is open for ${TRIAL_DAYS} days with no card, so you can run one month on both and compare the payslips.`,
        },
        {
          title: 'Open source and hosted in India',
          text: 'JantaHR’s code is public under AGPL-3.0, so you can read how every deduction is worked out. JantaHR Cloud keeps your data in India, and you can self-host the same product if you ever want to.',
        },
      ]}
      faq={[
        { q: 'Is JantaHR made by Zoho?', a: 'No. JantaHR is an independent product. Zoho Payroll and Zoho People are products of Zoho Corporation, named here only to compare published prices.' },
        { q: 'Is Zoho Payroll cheaper than JantaHR?', a: `For payroll alone above ${free?.freePayrollMax || ZOHO.freeUpTo} employees, yes. ${free?.freePayrollMax ? `Up to ${Math.min(ZOHO.freeUpTo, free.freePayrollMax)} employees both are free, and JantaHR’s Free plan also includes leave and attendance.` : `It is free for up to ${ZOHO.freeUpTo} employees, and JantaHR’s Free plan has no payroll.`} JantaHR Standard also covers leave, attendance, onboarding, exits, expenses and a helpdesk; on Zoho, leave and attendance need Payroll Premium or Zoho People.` },
        { q: 'Are these prices current?', a: `JantaHR prices come from our own plans. Zoho prices were read from its India pricing page on ${ZOHO_CHECKED} and may have changed since.` },
      ]}
      closing={{ title: 'Run one month on both.', text: 'Send us last month’s salary sheet and we will set up your workspace for free.', cta: { href: '/free-setup', label: 'Get free setup' } }}
    />
  );
}
