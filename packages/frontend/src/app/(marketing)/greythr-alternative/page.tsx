import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { relatedFor } from '@/components/marketing/related';
import { PLANS, TRIAL_DAYS } from '@/lib/plans';
import { GREYTHR, GREYTHR_CHECKED, KREDILY, KREDILY_CHECKED, ZOHO, ZOHO_CHECKED } from '@/components/marketing/rivals.constants';

export const metadata: Metadata = {
  title: 'greytHR alternative for small Indian companies',
  description: 'What payroll costs on JantaHR and on greytHR for 10, 25, 50 and 100 employees, what each includes, and when greytHR is the better choice.',
  alternates: { canonical: '/greythr-alternative' },
};


const free = PLANS.find((p) => p.key === 'FREE');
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
            free?.freePayrollMax ? `You have more than ${free.freePayrollMax} employees and want payroll free: greytHR offers a Starter plan with basic payroll, while JantaHR’s Free plan includes payroll only up to ${free.freePayrollMax} employees.` : 'You want a free plan that includes payroll: greytHR offers a Starter plan with basic payroll, while JantaHR’s Free plan covers HR, leave and attendance only.',
          ],
        },
        {
          title: 'Moving from greytHR',
          text: `Send us your employee and salary export and we set up your workspace for free. You can try every feature for ${TRIAL_DAYS} days with no card (greytHR’s trial is ${GREYTHR.trialDays} days), so you can run one month on both and compare the payslips.`,
        },
        {
          title: 'Other greytHR alternatives to look at',
          points: [
            `Zoho Payroll: free for up to ${ZOHO.freeUpTo} employees, then ${rupees(ZOHO.base.MONTHLY)} a month for ${ZOHO.included} (${rupees(ZOHO.base.ANNUAL)} billed yearly); leave and attendance need its Premium plan (its pricing page, ${ZOHO_CHECKED}).`,
            `Kredily: a Free Forever plan with payroll, and paid plans from ${rupees(KREDILY.perEmployee.PAYROLL_OS)} per employee a month with a ${KREDILY.minSeats}-employee minimum (its pricing page, ${KREDILY_CHECKED}).`,
            'Keka: prices are given on request, so compare a written quote for your headcount.',
            `JantaHR: per-employee pricing on Standard${standard?.minSeats ? ` from ${standard.minSeats} seats` : ''}, open source, and free setup from your salary sheet.`,
          ],
          link: { href: '/hrms-software', label: 'HRMS software in India compared' },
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
        { q: 'What are the best greytHR alternatives for a small company?', a: `For 10 to 50 people, the usual shortlist is Zoho Payroll, Kredily, Keka and JantaHR. Zoho Payroll and Kredily have free plans; Keka quotes on request; JantaHR charges per employee instead of a flat fee for 50 seats. Compare the monthly cost for your own headcount, and run one month on your shortlist before you switch.` },
      ]}
      related={relatedFor('/greythr-alternative')}
      closing={{ title: 'Run one month on both.', text: 'Send us last month’s salary sheet and we will set up your workspace for free.', cta: { href: '/free-setup', label: 'Get free setup' } }}
    />
  );
}
