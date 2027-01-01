import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { relatedFor } from '@/components/marketing/related';
import { PLANS, TRIAL_DAYS } from '@/lib/plans';
import { pageDescription } from '@/lib/site/site';

// 'attendance app for employees' is the largest HR search JantaHR can answer in India (OpenSEO, Dec 2026).
export const metadata: Metadata = {
  title: 'Attendance app for employees, free for small teams',
  description: pageDescription('/attendance-app'),
  alternates: { canonical: '/attendance-app' },
};

export default function AttendanceAppPage() {
  const limit = PLANS.find((p) => p.key === 'FREE')?.maxEmployees ?? 20;
  return (
    <SolutionPage
      nav="Attendance app"
      title="Attendance app for employees."
      lead={`Employees check in from their phone or browser inside the office radius, with an optional selfie. Shifts, late marks and leave land on one calendar, and payroll reads it. Free for up to ${limit} employees.`}
      primary={{ href: '/signup', label: 'Start for free' }}
      secondary={{ href: '/free-hr-software', label: 'See the Free plan' }}
      sections={[
        { title: 'Check-in that proves where people are', points: [
          'Check in and out from the Android app or any browser',
          'Geo-fence: check-in works only inside the office radius you set',
          'Optional selfie at check-in',
          'Shifts and rotating rosters, with grace minutes for late arrival and early exit',
        ] },
        { title: 'One calendar for the month', points: [
          'Present, leave, late and half days on a calendar each employee can see',
          'Employees tap a day to ask for a correction; the manager approves it',
          'Leave types with accrual, carry forward, encashment and comp-off',
          'Holiday lists by state',
        ] },
        { title: 'Attendance that flows into payroll', text: 'On the Standard plan and above, loss of pay and proration come straight from attendance and leave, so the payroll run uses the same days your managers approved. PF, ESI, TDS and professional tax are worked out in the same run.' },
        { title: `Free for up to ${limit} employees`, text: `Attendance, leave and self-service are on every plan, including Free. A new workspace starts with ${TRIAL_DAYS} days of every Professional feature, with no card needed. JantaHR is also open source (AGPL-3.0), so you can run the whole product on your own servers.` },
      ]}
      faq={[
        { q: 'Is there a free attendance app for employees in India?', a: `Yes. JantaHR's Free plan covers attendance, leave and self-service for teams of up to ${limit} employees, with no time limit. Bigger teams can self-host the open-source edition for free or pick a paid plan.` },
        { q: 'Can employees mark attendance from home?', a: 'Check-in is limited to the office radius you set. An employee who worked elsewhere asks for a correction for that day, and the manager approves or rejects it.' },
        { q: 'Does it need a biometric device?', a: 'No. Employees check in from the Android app or a browser, with location and an optional selfie, so there is no hardware to buy.' },
        { q: 'Can attendance cut salary for absent days?', a: 'Yes, on the Standard plan and above: unpaid absences become loss of pay in the monthly payroll run.' },
      ]}
      related={relatedFor('/attendance-app')}
      closing={{ title: 'Start taking attendance today.', text: `Free for up to ${limit} employees. Send us your employee list and we will set it up at no cost.`, cta: { href: '/free-setup', label: 'Get free setup' } }}
    />
  );
}
