import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { PLANS, TRIAL_DAYS } from '@/lib/plans';

export const metadata: Metadata = {
  title: 'greytHR alternative for small Indian companies',
  description: 'What payroll costs on JantaHR and on greytHR for 10, 25, 50 and 100 employees, what each includes, and when greytHR is the better choice.',
  alternates: { canonical: '/greythr-alternative' },
};

/**
 * greytHR's prices as its own pricing page showed them on GREYTHR_CHECKED (https://www.greythr.com/in/pricing/):
 * Essential ₹3,495 a month for up to 50 employees, then ₹45 per employee; 7-day trial; no annual discount.
 * Re-check that page before changing any figure here, and update the date with it.
 */
const GREYTHR_CHECKED = '15 December 2026';
const GREYTHR = { base: 3495, included: 50, extra: 45, trialDays: 7 };

const standard = PLANS.find((p) => p.key === 'STANDARD');
const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const greythrMonth = (n: number) => GREYTHR.base + Math.max(0, n - GREYTHR.included) * GREYTHR.extra;
const jantaMonth = (n: number, cycle: 'MONTHLY' | 'ANNUAL') => standard?.pricePaise ? (standard.pricePaise[cycle] * Math.max(n, standard.minSeats)) / 100 : 0;

const HEADCOUNTS = [10, 25, 50, 100];

export default function GreythrAlternativePage() {
  return (
    <SolutionPage
      nav="greytHR alternative"
      title="A greytHR alternative for companies of 10 to 50 people."
      lead="Payroll with PF, ESI, TDS, professional tax and LWF, priced per employee instead of a flat fee for 50, so a 15-person company does not pay for 35 empty seats."
      primary={{ href: '/signup', label: 'Start free trial' }}
      secondary={{ href: '/free-setup', label: 'Get free setup' }}
      sections={[
        {
          title: 'What payroll costs each month',
          text: `JantaHR Standard against greytHR Essential, before GST. greytHR figures are from its pricing page on ${GREYTHR_CHECKED}.`,
          points: HEADCOUNTS.map((n) => `${n} employees: JantaHR ${rupees(jantaMonth(n, 'MONTHLY'))} (${rupees(jantaMonth(n, 'ANNUAL'))} billed yearly), greytHR ${rupees(greythrMonth(n))}.`),
        },
        {
          title: 'Where JantaHR costs less, and where it does not',
          text: `Under about 50 employees JantaHR costs less, because you pay only for the people you have. At 100 employees the two are close, and greytHR's monthly price is lower than JantaHR's monthly price. Check both pricing pages for your own headcount.`,
        },
        {
          title: 'What you get on JantaHR Standard',
          points: [
            'Monthly payroll with PF, ESI, professional tax, LWF and TDS worked out.',
            'Payslips, bank advice, the EPF ECR file and the ESI file from the same run.',
            'Every statutory due date on one compliance calendar.',
            'Leave, attendance with geo-fenced check-in, and employee self-service.',
            'Onboarding, exits and full and final settlement, expenses and a helpdesk.',
          ],
        },
        {
          title: 'When greytHR may suit you better',
          points: [
            'You want a vendor with a long track record and a large support team. JantaHR is newer and run by a small team.',
            'You need Form 16 files, filing on government portals, bank payouts, Tally export or SSO today. JantaHR does not have these yet.',
            'You want a free plan that includes payroll: greytHR offers a Starter plan with basic payroll, while JantaHR’s Free plan covers HR, leave and attendance only.',
          ],
        },
        {
          title: 'Moving from greytHR',
          text: `Send us your employee and salary export and we set up your workspace for free. You can try every feature for ${TRIAL_DAYS} days with no card (greytHR’s trial is ${GREYTHR.trialDays} days), so you can run one month on both and compare the payslips.`,
        },
        {
          title: 'Open source',
          text: 'JantaHR’s code is public under AGPL-3.0, so you can read how every deduction is worked out, and run the same product on your own servers if you ever want to leave the cloud.',
        },
      ]}
      faq={[
        { q: 'Is JantaHR made by greytHR?', a: 'No. JantaHR is an independent product. greytHR is a trademark of its owner, named here only to compare published prices.' },
        { q: 'Are these prices current?', a: `JantaHR prices come from our own plans. greytHR prices were read from its pricing page on ${GREYTHR_CHECKED} and may have changed since.` },
        { q: 'Who is responsible for the payroll figures?', a: 'You are, as the employer. JantaHR keeps its rules current with central and state notifications, but have your chartered accountant review the outputs before you file or pay.' },
      ]}
      closing={{ title: 'Run one month on both.', text: 'Send us last month’s salary sheet and we will set up your workspace for free.', cta: { href: '/free-setup', label: 'Get free setup' } }}
    />
  );
}
