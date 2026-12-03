'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CalendarCheck, ClipboardList, FileWarning, LifeBuoy, TrendingDown, UserMinus, UserPlus, Users } from 'lucide-react';
import { DonutChart, GroupedBarChart, HBarChart } from '@/components/charts/lazy-charts';
import { QueryBoundary } from '@/components/common/states';
import { StatCard } from '@/components/common/stat-card';
import { CelebrationsCard, SectionCard } from '@/components/dashboard/widgets';
import { SetupGuide } from '@/components/onboarding/setup-guide';
import { useComplianceCalendar } from '@/hooks/compliance/use-compliance';
import { useAdminDashboard } from '@/hooks/reports/use-reports';
import { useModuleOn } from '@/hooks/billing/use-module';
import type { FeatureKey } from '@/types/billing';
import { formatDate, formatINRCompact } from '@/lib/format';

export function AdminDashboard() {
  const router = useRouter();
  const q = useAdminDashboard();
  const on = useModuleOn();
  return (
    <QueryBoundary query={q} rows={6}>
      {(d) => {
        const a = d.attendanceToday;
        const pending = d.pending;
        // a company of one has nothing to chart yet: say what will appear and where to start instead of drawing empty axes
        const solo = d.headcount.active <= 1;
        // rows of switched-off modules (Settings > Modules) are left out
        const rows = ([
          ['Leave requests', pending.leave, '/hr/leave', ClipboardList, undefined], ['Attendance requests', pending.attendanceRequests, '/hr/attendance', CalendarCheck, 'attendance'], ['Expense claims', pending.expenses, '/approvals', ClipboardList, 'expenses'],
          ['Tax declarations', pending.taxDeclarations, '/hr/payroll', FileWarning, 'payroll'], ['Resignations', pending.separations, '/hr/lifecycle', UserMinus, 'lifecycle'], ['Open helpdesk tickets', pending.helpdesk, '/me/helpdesk', LifeBuoy, 'helpdesk'],
          ['Overdue onboarding tasks', pending.overdueOnboarding, '/hr/lifecycle', FileWarning, 'lifecycle'],
        ] as [string, number, string, typeof ClipboardList, FeatureKey | undefined][]).filter(([, count, , , f]) => count > 0 && (!f || on(f)));
        return (
          <div className="space-y-4">
            <SetupGuide />
            {/* what needs attention today comes first: requests waiting on HR and the next statutory deadlines */}
            <div className="grid gap-4 lg:grid-cols-2">
              <SectionCard title="Pending with HR" flush>
                {rows.length === 0 ? <p className="px-6 py-3 text-caption text-muted-foreground">Nothing pending.</p> : (
                  <ul className="divide-y">
                    {rows.map(([label, count, href, I]) => {
                      return <li key={String(label)}><button onClick={() => router.push(String(href))} className="flex min-h-11 w-full items-center justify-between px-6 py-2 text-caption hover:bg-accent/50"><span className="flex items-center gap-2"><I className="h-4 w-4 text-muted-foreground" />{String(label)}</span><span className="min-w-6 rounded-full bg-muted px-2 text-center text-fine font-semibold text-warning">{String(count)}</span></button></li>;
                    })}
                  </ul>
                )}
              </SectionCard>
              {on('statutory') && <DeadlinesCard />}
            </div>

            {/* then headcount and today's attendance */}
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="grid content-start grid-cols-2 gap-3 lg:col-span-2">
                <StatCard label="Active employees" value={d.headcount.active} icon={Users} onClick={() => router.push('/hr/employees')} />
                <StatCard label="Joined this month" value={d.headcount.joinersThisMonth} icon={UserPlus} tone="success" />
                <StatCard label="Exits this FY" value={d.headcount.exitsThisFY} hint={`${d.headcount.attritionRatePercent}% attrition`} icon={UserMinus} tone={d.headcount.attritionRatePercent > 15 ? 'destructive' : 'default'} />
                {on('recruitment') && <StatCard label="Open positions" value={d.recruitment.openPositions} hint={`${d.recruitment.activeApplicants} active applicants`} icon={TrendingDown} tone="info" onClick={() => router.push('/hr/recruitment')} />}
              </div>
              {on('attendance') && <SectionCard title="Attendance today" flush action={<button onClick={() => router.push('/hr/attendance')} className="hit text-fine font-semibold text-primary hover:underline">Details</button>}>
                <ul className="divide-y text-caption">
                  {[['Present / WFH', a.present, 'bg-success'], ['On leave', a.onLeave, 'bg-info'], ['Half day', a.halfDay, 'bg-warning'], ['Absent', a.absent, 'bg-destructive'], ['Not marked', a.notMarked, 'bg-muted-foreground']].map(([l, v, c]) => (
                    <li key={String(l)} className="flex items-center justify-between px-6 py-2"><span className="flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${c}`} aria-hidden />{l}</span><span className="font-semibold tabular-nums">{v}</span></li>
                  ))}
                </ul>
              </SectionCard>}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              {on('payroll') && <SectionCard title="Payroll cost trend">
                {d.payrollTrend.length === 0 ? <Hint text="Gross pay, net pay and employer contributions for each month appear here after your first payroll run." href="/hr/payroll" cta="Go to payroll" /> : (
                  <GroupedBarChart label="Payroll cost trend" data={d.payrollTrend} xKey="label" keys={[{ key: 'gross', label: 'Gross' }, { key: 'net', label: 'Net pay' }, { key: 'employerCost', label: 'Employer contributions' }]} formatValue={formatINRCompact} />
                )}
              </SectionCard>}
              <SectionCard title="Headcount by department">{solo ? <Hint text="Add employees and assign them to departments to see how your headcount is spread." href="/hr/employees" cta="Add employees" /> : <HBarChart label="Headcount by department" data={d.byDepartment} />}</SectionCard>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <SectionCard title="Gender split">{solo ? <Hint text="Shown once you have more than one employee." /> : <DonutChart label="Gender split" data={d.byGender} />}</SectionCard>
              <SectionCard title="Employment type">{solo ? <Hint text="Permanent, contract, intern and fixed-term headcount, once you have more than one employee." /> : <DonutChart label="Employment type" data={d.byEmploymentType} />}</SectionCard>
              <CelebrationsCard data={d.celebrations} />
            </div>
          </div>
        );
      }}
    </QueryBoundary>
  );
}

function Hint({ text, href, cta }: { text: string; href?: string; cta?: string }) {
  return (
    <p className="text-caption text-muted-foreground">
      {text}{href && cta && <> <Link href={href} className="font-semibold text-primary hover:underline">{cta}</Link></>}
    </p>
  );
}

/** Next statutory deadlines (compliance calendar), overdue first. */
function DeadlinesCard() {
  const router = useRouter();
  const q = useComplianceCalendar();
  const open = (q.data?.items ?? []).filter((i) => i.status !== 'DONE').slice(0, 6);
  return (
    <SectionCard title="Statutory deadlines" flush action={<button onClick={() => router.push('/hr/compliance')} className="hit text-fine font-semibold text-primary hover:underline">Calendar</button>}>
      {q.isLoading ? <p className="px-6 py-3 text-caption text-muted-foreground">Loading…</p> : open.length === 0 ? <p className="px-6 py-3 text-caption text-muted-foreground">No open deadlines in the next 60 days.</p> : (
        <ul className="divide-y">{open.map((i) => (
          <li key={i.key} className="flex items-center gap-3 px-6 py-2 text-caption">
            <span className={`w-14 shrink-0 text-fine font-semibold tabular-nums ${i.status === 'OVERDUE' ? 'text-destructive' : i.status === 'DUE_SOON' ? 'text-warning' : 'text-muted-foreground'}`}>{formatDate(i.dueDate, false).replace(/ \d{4}$/, '')}</span>
            <span className="min-w-0 flex-1 truncate">{i.title}</span>
          </li>
        ))}</ul>
      )}
    </SectionCard>
  );
}
