import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { relatedFor } from '@/components/marketing/related';
import { PLANS, TRIAL_DAYS, formatRupees } from '@/lib/plans';
import { pageDescription } from '@/lib/site/site';

export const metadata: Metadata = {
  title: 'Keka alternative for small Indian companies',
  description: pageDescription('/keka-alternative'),
  alternates: { canonical: '/keka-alternative' },
};

/**
 * What Keka's own pricing page (https://www.keka.com/pricing-keka) showed on KEKA_CHECKED: plan names (Foundation, Strength,
 * Growth) with no prices, a free trial button, and an FAQ that says a nominal setup fee applies, with no amount.
 * Re-check that page before changing anything here, and update the date with it.
 */
const KEKA_CHECKED = '19 December 2026';

const free = PLANS.find((p) => p.key === 'FREE');
const standard = PLANS.find((p) => p.key === 'STANDARD');
const professional = PLANS.find((p) => p.key === 'PROFESSIONAL');
const perEmployee = (p?: typeof standard) => p?.pricePaise ? `${formatRupees(p.pricePaise.ANNUAL)} per employee a month billed yearly, or ${formatRupees(p.pricePaise.MONTHLY)} monthly` : 'per employee a month';

export default function KekaAlternativePage() {
  const freeLimit = free?.maxEmployees ?? 20;
  return (
    <SolutionPage
      nav="Keka alternative"
      title="A Keka alternative for companies of 10 to 50 people."
      lead="HR and payroll for Indian companies with every price on the page, free setup, and nothing to negotiate before you can see what you will pay."
      primary={{ href: '/pricing', label: 'See every price' }}
      secondary={{ href: '/free-setup', label: 'Get free setup' }}
      sections={[
        {
          title: 'Prices you can see before you talk to anyone',
          points: [
            `Free: HR, leave and attendance for up to ${freeLimit} employees${free?.freePayrollMax ? `, and payroll for up to ${free.freePayrollMax}` : ''}.`,
            `Standard, with payroll and statutory compliance: ${perEmployee(standard)}.`,
            `Professional, with appraisals, hiring and analytics: ${perEmployee(professional)}.`,
            'Setup is free on every plan: we import your employees and salaries for you.',
          ],
        },
        {
          title: 'How Keka prices',
          text: `On ${KEKA_CHECKED}, Keka’s pricing page listed its plans without prices and said a setup fee applies. For a quote you talk to its sales team.`,
        },
        {
          title: 'What JantaHR Standard covers',
          points: [
            'Monthly payroll with PF, ESI, professional tax, LWF and TDS worked out.',
            'Payslips, bank advice, the EPF ECR file and the ESI file from the same run.',
            'Every statutory due date on one compliance calendar.',
            'Leave, geo-fenced attendance and employee self-service on the web and on phones.',
            'Onboarding, exits and full and final settlement, expenses and a helpdesk.',
          ],
        },
        {
          title: 'When Keka may suit you better',
          points: [
            'You have more than a few hundred employees and want a large vendor with account managers.',
            'You need Form 16 files, bank payouts, Tally export or SSO today. JantaHR does not have these yet.',
            'You want a long track record and many customer reviews. JantaHR is newer and run by a small team.',
          ],
        },
        {
          title: 'Try it on your own payroll',
          text: `Every feature is open for ${TRIAL_DAYS} days with no card. Send us last month’s salary sheet and we set up the workspace, so you can compare one month’s payslips side by side.`,
        },
        {
          title: 'Open source and hosted in India',
          text: 'JantaHR’s code is public under AGPL-3.0, so you can read how every deduction is worked out. JantaHR Cloud keeps your data in India, and you can self-host the same product.',
        },
      ]}
      faq={[
        { q: 'Is JantaHR made by Keka?', a: 'No. JantaHR is an independent product. Keka is a trademark of its owner, named here only to describe its published pricing page.' },
        { q: 'How much does Keka cost?', a: `Keka’s pricing page did not list prices on ${KEKA_CHECKED}; it offers quotes through its sales team. JantaHR’s prices are all on our pricing page.` },
        { q: 'Who is responsible for the payroll figures?', a: 'You are, as the employer. JantaHR keeps its rules current with central and state notifications, but have your chartered accountant review the outputs before you file or pay.' },
      ]}
      related={relatedFor('/keka-alternative')}
      closing={{ title: 'See your price in a minute.', text: 'Pick your headcount on the pricing page, or send us your salary sheet for a free setup.', cta: { href: '/pricing', label: 'See every price' } }}
    />
  );
}
