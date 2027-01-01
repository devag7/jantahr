import type { Metadata } from 'next';
import { SolutionPage } from '@/components/marketing/solution-page';
import { relatedFor } from '@/components/marketing/related';
import { PLANS, TRIAL_DAYS } from '@/lib/plans';
import { pageDescription } from '@/lib/site/site';

// 'leave management system' is a low-competition search with buyer intent in India (OpenSEO, Dec 2026).
export const metadata: Metadata = {
  title: 'Leave management system, free for small teams',
  description: pageDescription('/leave-management-system'),
  alternates: { canonical: '/leave-management-system' },
};

export default function LeaveManagementPage() {
  const limit = PLANS.find((p) => p.key === 'FREE')?.maxEmployees ?? 20;
  return (
    <SolutionPage
      nav="Leave management system"
      title="Leave management system."
      lead={`Employees apply for leave from their phone, managers approve in one tap, and balances accrue, carry forward and encash by your policy. Free for up to ${limit} employees, with loss of pay flowing into payroll on paid plans.`}
      primary={{ href: '/signup', label: 'Start for free' }}
      secondary={{ href: '/attendance-app', label: 'See the attendance app' }}
      sections={[
        { title: 'Leave policies the way Indian companies write them', points: [
          'Any leave types: earned, casual, sick, maternity, comp-off, unpaid',
          'Monthly or yearly accrual, with carry forward limits',
          'A leave year that starts in January or April',
          'Encashment with a cap on days, approved by HR',
          'Opening balances when you move from a spreadsheet',
        ] },
        { title: 'Apply, approve, done', points: [
          'Employees apply from the Android app or any browser and see their balance first',
          'Half days, and holidays and weekly offs skipped from the count',
          'Managers approve or reject with a comment; nobody approves their own leave',
          'Comp-off requests for weekend or holiday work',
          'A team calendar so managers see who is away before they approve',
        ] },
        { title: 'Leave that payroll already knows', text: 'On the Standard plan and above, approved unpaid leave becomes loss of pay in the monthly run, and leave encashment is paid as an earning. In the full and final settlement, the encashable balance is paid out at wages ÷ 30 a day.' },
        { title: `Free for up to ${limit} employees`, text: `Leave, attendance and self-service are on every plan, including Free. A new workspace starts with ${TRIAL_DAYS} days of every Professional feature, with no card. JantaHR is open source (AGPL-3.0), so you can also run it on your own servers.` },
      ]}
      faq={[
        { q: 'Is there a free leave management system for small businesses?', a: `Yes. JantaHR's Free plan covers leave, attendance and self-service for up to ${limit} employees, with no time limit. Bigger teams can self-host the open-source edition or pick a paid plan.` },
        { q: 'Can it handle earned leave accrual and carry forward?', a: 'Yes. Set how many days accrue each month or year, how many carry into the next leave year, and how many can be encashed. Balances update on their own.' },
        { q: 'Can employees apply for leave from their phone?', a: 'Yes, from the JantaHR Android app or any browser. They see their balance before they apply, and get the decision as a notification.' },
        { q: 'Does unpaid leave cut salary automatically?', a: 'On the Standard plan and above, approved unpaid leave and absences become loss of pay in that month\'s payroll run.' },
        { q: 'How is leave encashment calculated on leaving?', a: 'Encashable days × wages ÷ 30, where wages are Basic + DA topped up to half of pay under the labour codes. Try the full and final settlement calculator to see the figure for one employee.' },
      ]}
      related={relatedFor('/leave-management-system')}
      closing={{ title: 'Stop tracking leave in a spreadsheet.', text: `Free for up to ${limit} employees. Send us your leave policy and employee list, and we will set it up at no cost.`, cta: { href: '/free-setup', label: 'Get free setup' } }}
    />
  );
}
