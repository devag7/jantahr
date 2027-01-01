import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { relatedFor } from '@/components/marketing/related';
import { PLANS, TRIAL_DAYS, formatRupees } from '@/lib/plans';
import { pageDescription } from '@/lib/site/site';
import { ANDROID_PLAY_LIVE } from '@/components/marketing/features.constants';
import { GREYTHR, GREYTHR_CHECKED, KREDILY, KREDILY_CHECKED, ZOHO, ZOHO_CHECKED, ZOHO_PREMIUM } from '@/components/marketing/rivals.constants';

export const metadata: Metadata = {
  title: 'HRMS software for Indian companies',
  description: pageDescription('/hrms-software'),
  alternates: { canonical: '/hrms-software' },
};

const free = PLANS.find((p) => p.key === 'FREE');
const standard = PLANS.find((p) => p.key === 'STANDARD');
const freeLimit = free?.maxEmployees ?? 20;
const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const N = 25;
const jantaMonth = (cycle: 'MONTHLY' | 'ANNUAL') => standard?.pricePaise ? (standard.pricePaise[cycle] * Math.max(N, standard.minSeats)) / 100 : 0;
const greythrMonth = GREYTHR.base + Math.max(0, N - GREYTHR.included) * GREYTHR.extra;
const zohoMonth = ZOHO.base.MONTHLY + Math.max(0, N - ZOHO.included) * ZOHO.extra.MONTHLY;
const zohoPremiumMonth = ZOHO_PREMIUM.base.MONTHLY + Math.max(0, N - ZOHO_PREMIUM.included) * ZOHO_PREMIUM.extra.MONTHLY;
const kredilyMonth = Math.max(N, KREDILY.minSeats) * KREDILY.perEmployee.PAYROLL_OS;
const standardPrice = standard?.pricePaise ? `${formatRupees(standard.pricePaise.MONTHLY)} per employee a month, or ${formatRupees(standard.pricePaise.ANNUAL)} billed yearly` : 'per employee a month';

export default function HrmsSoftwarePage() {
  return (
    <SolutionPage
      nav="HRMS software"
      title="HRMS software for Indian companies."
      lead={`Employee records, leave, attendance, payroll and statutory compliance in one system built for Indian rules. Free for up to ${freeLimit} employees; payroll from ${standardPrice}.`}
      primary={{ href: '/signup', label: 'Start free trial' }}
      secondary={{ href: '/free-setup', label: 'Get free setup' }}
      sections={[
        { title: 'What the HRMS covers', points: [
          'Core HR: one record per employee, with PAN, Aadhaar and bank details encrypted field by field, a document vault and an org chart.',
          'Leave: leave types and balances, approvals by the manager, and loss of pay that flows into payroll.',
          'Attendance: check-in from a browser or a phone inside a geo-fenced office radius, shifts, rosters and a monthly calendar with corrections.',
          'Payroll: salary structures from CTC, the monthly run, payslips, TDS projection and investment declarations.',
          'Compliance: PF, ESI, professional tax for 11 states, labour welfare fund, the EPF ECR file, bank advice and a compliance calendar.',
          'Exits: full and final settlement with gratuity, leave encashment and notice pay.',
        ] },
        { title: 'Built for Indian rules', points: [
          'The labour codes\' 50% wage rule, in force from 21 November 2025, applied to PF, gratuity, bonus and final settlements.',
          'The ₹25,000 PF wage ceiling from 17 September 2026.',
          'Fixed-term employees\' gratuity after one year.',
          'The OSH Code limit of 125 overtime hours a quarter, tracked per employee.',
        ] },
        { title: 'What it costs', points: [
          `Free for up to ${freeLimit} employees: core HR, leave and attendance${free?.freePayrollMax ? `, plus payroll for up to ${free.freePayrollMax}` : ''}.`,
          `Standard, with payroll and compliance: ${standardPrice}.`,
          `${TRIAL_DAYS} days of every Professional feature to try first, with no card.`,
          'Free setup: send last month\'s salary sheet and we load your company for you.',
        ] },
        { title: `HRMS prices in India for ${N} employees`, text: 'Monthly price billed monthly, before GST, from each vendor\'s own pricing page on the date shown.', points: [
          `JantaHR Standard, payroll with leave and attendance: ${rupees(jantaMonth('MONTHLY'))} (${rupees(jantaMonth('ANNUAL'))} billed yearly).`,
          `greytHR Essential: ${rupees(greythrMonth)}, a flat fee for up to ${GREYTHR.included} employees (${GREYTHR_CHECKED}).`,
          `Zoho Payroll Standard: ${rupees(zohoMonth)} for payroll; ${rupees(zohoPremiumMonth)} on Premium for leave and attendance too (${ZOHO_CHECKED}).`,
          `Kredily: a Free Forever plan, or ${rupees(kredilyMonth)} on Bharat Payroll OS with a ${KREDILY.minSeats}-employee minimum (${KREDILY_CHECKED}).`,
          'Keka: quote on request.',
        ], link: { href: '/greythr-alternative', label: 'JantaHR and greytHR at 10 to 100 employees' } },
        { title: 'Open source if you need it', text: 'The whole product is open source. Run JantaHR Cloud, or host the same code on your own servers with Docker and Supabase.' },
      ]}
      faq={[
        { q: 'What is HRMS software?', a: 'A human resource management system keeps employee records and runs the HR work around them: leave, attendance, payroll, statutory compliance, onboarding and exits.' },
        { q: 'Which HRMS is best for a small business in India?', a: `One that does Indian payroll and compliance without a long rollout. JantaHR is free for up to ${freeLimit} employees${free?.freePayrollMax ? `, payroll included up to ${free.freePayrollMax},` : ''} and adds payroll for larger teams on the Standard plan.` },
        { q: 'What are the top HRMS software in India?', a: 'For small and mid-sized Indian companies the names that come up most are greytHR, Zoho People and Zoho Payroll, Keka, Kredily and JantaHR. They differ most on price model (flat fee, per employee or quote), on whether leave and attendance cost extra, and on free plans. The prices above, and the comparison pages linked from them, show the monthly cost side by side.' },
        { q: 'Does JantaHR file PF and ESI returns?', a: 'It works out every contribution and prepares the EPF ECR and ESI files. You upload them and pay the challans on the EPFO and ESIC portals.' },
        { q: 'Is there a mobile app?', a: `Employees check in, apply for leave and see payslips in a phone browser, which can be added to the home screen. The Android app does the same${ANDROID_PLAY_LIVE ? '.' : ' and is in closed testing on Google Play.'}` },
      ]}
      related={relatedFor('/hrms-software')}
      closing={{ title: 'Move HR off spreadsheets this month.', text: 'Send us last month\'s salary sheet and we will set up JantaHR for your company for free.', cta: { href: '/free-setup', label: 'Get free setup' } }}
    />
  );
}
