import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { relatedFor } from '@/components/marketing/related';
import { PLANS, TRIAL_DAYS, formatRupees } from '@/lib/plans';

export const metadata: Metadata = {
  title: 'Free HR and payroll setup',
  description: 'Send us your employee list and salary details: we import your people, set up salaries, leave and attendance, and check your first payroll run with you. Setup is free.',
  alternates: { canonical: '/free-setup' },
};

const standard = PLANS.find((p) => p.key === 'STANDARD');
const free = PLANS.find((p) => p.key === 'FREE');
const price = standard?.pricePaise ? `${formatRupees(standard.pricePaise.MONTHLY)} per employee a month (${formatRupees(standard.pricePaise.ANNUAL)} billed yearly)` : 'per employee a month';

export default function FreeSetupPage() {
  return (
    <SolutionPage
      nav="Free setup"
      title="We set up JantaHR for you. Free."
      lead="Send us your employee list and salary details. We import your people, set up salaries, leave and attendance, and go through your first payroll run with you."
      primary={{ href: '/contact?topic=setup', label: 'Request free setup' }}
      secondary={{ href: '/signup', label: 'Start free trial' }}
      sections={[
        { title: 'What we do', points: [
          'Import your employees from a spreadsheet: joining dates, departments, PAN, UAN, ESI numbers and bank details.',
          'Set up a salary structure and CTC for each person.',
          'Add your leave policies and this year’s holiday list.',
          'Mark your office location for geo-fenced check-in.',
          'Invite your managers and employees.',
          'Go through your first payroll run with you before salaries are paid.',
        ] },
        { title: 'What we need from you', points: [
          'Your employee list, in any spreadsheet format.',
          'Last month’s salary sheet or payslips.',
          'Your leave policy and holiday list.',
          'PF, ESI and professional tax registration numbers, if you have them.',
        ] },
        { title: 'How it works', points: [
          'Request setup on the contact page.',
          'A 30-minute call to understand how you run payroll today.',
          'We set up your workspace and send you a short checklist to review.',
          'You check the figures, then run payroll yourself each month.',
        ] },
        { title: 'Who it is for', text: 'Companies in India with about 10 to 200 employees that run payroll in spreadsheets, through their CA, or in software they want to leave. If you have more than 200 people, write to us and we will plan the move with you.' },
        { title: 'Your data', text: 'JantaHR stores data in India (Supabase, Mumbai region), encrypted at rest, with PAN, Aadhaar and bank numbers encrypted field by field. We agree on the call how you send the files, and use them only to set up your workspace.' },
        { title: 'What it costs', text: `Setup costs nothing. The first ${TRIAL_DAYS} days include every Professional feature, with no card needed. After that, ${free?.freePayrollMax ? `payroll stays free for up to ${free.freePayrollMax} employees; larger teams use` : 'payroll is on'} the Standard plan at ${price}, and teams of up to ${free?.maxEmployees ?? 20} can stay on the Free plan for leave, attendance and self-service.` },
      ]}
      faq={[
        { q: 'Is the setup really free?', a: 'Yes. You pay only if you choose a paid plan after the trial, at the prices on the pricing page.' },
        { q: 'Do we sign a long contract?', a: 'No. Plans are billed monthly or yearly through Razorpay, and you can cancel at any time. The refunds page explains what happens to a payment when you cancel.' },
        { q: 'We use another HR tool today. Can you move us?', a: 'Yes, if you can export your employee list and last month’s salaries as a spreadsheet. Most HR and payroll tools can export to Excel or CSV.' },
        { q: 'Who checks the payroll figures?', a: 'We go through the first run with you, but payroll stays your responsibility as an employer. Have your chartered accountant review the outputs before you file or pay.' },
      ]}
      related={relatedFor('/free-setup')}
      closing={{ title: 'Move your payroll this month.', text: 'Tell us your company size and how you run payroll today. We reply within 2 working days.', cta: { href: '/contact?topic=setup', label: 'Request free setup' } }}
    />
  );
}
