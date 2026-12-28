'use client';
import * as React from 'react';
import Link from 'next/link';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { ArrowRight, Check } from 'lucide-react';
import { Pill } from '@/components/marketing/pill';
import { ProductShot } from '@/components/marketing/product-shot';
import { APP_SCREENS, srcSetOf, type ShotName } from '@/components/marketing/shots';
import { TabsList, TabsTrigger } from '@/components/ui/tabs';
import { freeUpTo, lowestPlanWith } from '@/lib/plans';
import type { FeatureKey } from '@/types/billing';

/** One tab per area of the product; `points` are lines from /features, `anchor` is that group's id there. */
/** `plan` overrides the catalogue label when the points span plans. */
const MODULES: { key: string; tab: string; more: string; feature: FeatureKey; plan?: string; title: string; text: string; points: string[]; anchor: string; shot: ShotName | 'phone' }[] = [
  { key: 'payroll', tab: 'Payroll', more: 'Every payroll feature', feature: 'payroll', anchor: 'payroll', shot: 'payroll',
    title: 'Payroll, from attendance to payslips.', text: 'Loss of pay, arrears and loans go in; payslips and the bank advice come out of the same run.',
    points: ['Salary structures built from CTC with formulas', 'Loss of pay and proration from attendance', 'Bonus, arrears, loans and salary advances', 'TDS projected under the old and new regimes', 'Payslips published the moment you approve'] },
  { key: 'compliance', tab: 'Compliance', more: 'Every compliance feature', feature: 'statutory', anchor: 'compliance', shot: 'compliance',
    title: 'Return files and every due date.', text: 'PF, ESI, professional tax and LWF worked out each month, and each due date tracked until you mark it filed.',
    points: ['EPF ECR file for the month', 'ESI, professional tax and salary register files', 'Bank advice for NEFT or IMPS', 'Quarterly TDS extract for Form 24Q (Form 143)', 'Deadlines marked filed with the challan number'] },
  { key: 'attendance', tab: 'Attendance and leave', more: 'Every attendance and leave feature', feature: 'attendance', anchor: 'attendance', shot: 'attendance',
    title: 'Check-in from the office, leave by your rules.', text: 'Geo-fenced check-in, shifts and rosters, and leave balances that accrue on their own.',
    points: ['Check-in from a browser or phone inside the office radius', 'Shifts and rotating rosters with late and early grace', 'Leave types with accrual, carry forward and encashment', 'Comp-off and holiday lists by state', 'Corrections and leave approved by the manager'] },
  { key: 'self-service', tab: 'Self-service', more: 'Every self-service feature', feature: 'selfService', plan: 'Every plan, including Free. Payslips, tax, expenses and the helpdesk on the Standard plan and above', anchor: 'self-service', shot: 'phone',
    title: 'Employees answer their own questions.', text: 'Leave, attendance, payslips and tax declarations, from any browser or phone.',
    points: ['Leave balances and requests', 'Payslips as PDF', 'Investment declarations and a regime comparison', 'Expense claims with receipt photos', 'Helpdesk tickets to HR'] },
  { key: 'talent', tab: 'Hiring and reviews', more: 'Every hiring and review feature', feature: 'recruitment', anchor: 'talent', shot: 'recruitment',
    title: 'From the careers page to the appraisal.', text: 'Openings on your own careers page, an applicant pipeline, then goals and review cycles.',
    points: ['A public careers page that takes applications', 'A pipeline from applied to hired', 'Hire into an employee record in one step', 'Weighted goals with self-ratings', 'Calibration that ends in a salary revision'] },
  { key: 'core', tab: 'Core HR', more: 'Every core HR feature', feature: 'core', anchor: 'core-hr', shot: 'overview',
    title: 'One record for every employee.', text: 'Payroll, leave, attendance and every report read from the same employee record.',
    points: ['Import employees from a spreadsheet', 'Directory and org chart', 'Document vault with expiry dates', 'Policies with acknowledgement', 'Announcements to the whole company'] },
];

/** "Every plan" for a feature the Free plan has; otherwise the first paid plan that includes it. */
function planLabel(feature: FeatureKey) {
  const plan = lowestPlanWith(feature);
  if (!plan) return null;
  if (plan.key === 'FREE') return 'Every plan, including Free';
  const upTo = freeUpTo(feature);
  return upTo ? `Free for up to ${upTo} employees; ${plan.name} plan and above for larger teams` : `${plan.name} plan and above`;
}

/**
 * The home page's module showcase: pill tabs over a two-column panel (what it does, five points, the plan, two
 * actions, and a real screenshot). Every panel is in the HTML, hidden when not selected, so search engines, the
 * Markdown copy and screen readers that browse by heading still read all of it.
 */
export function ModuleTabs() {
  const [value, setValue] = React.useState(MODULES[0].key);
  const phone = APP_SCREENS.payslips;
  return (
    <TabsPrimitive.Root value={value} onValueChange={setValue}>
      <div className="flex justify-center">
        <TabsList aria-label="Modules" className="p-1.5">
          {MODULES.map((m) => <TabsTrigger key={m.key} value={m.key} className="h-10 px-4 sm:px-5">{m.tab}</TabsTrigger>)}
        </TabsList>
      </div>
      {MODULES.map((m) => {
        const label = m.plan ?? planLabel(m.feature);
        return (
          <TabsPrimitive.Content key={m.key} value={m.key} forceMount
            className="mt-8 grid items-center gap-10 rounded-panel bg-card p-6 data-[state=inactive]:hidden sm:p-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
            <div>
              <h3 className="text-display-sm font-semibold">{m.title}</h3>
              <p className="mt-3 text-body text-secondary-foreground">{m.text}</p>
              <ul className="mt-6 space-y-3">
                {m.points.map((p) => (
                  <li key={p} className="flex gap-3 text-body">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Check className="h-3.5 w-3.5" aria-hidden /></span>{p}
                  </li>
                ))}
              </ul>
              {label && <p data-plan className="mt-5 text-fine text-muted-foreground">{label}</p>}
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Pill href="/signup">Start free trial</Pill>
                <Link href={`/features#${m.anchor}`} className="inline-flex items-center gap-1.5 text-body text-primary hover:underline">{m.more}<ArrowRight className="h-4 w-4" aria-hidden /></Link>
              </div>
            </div>
            {m.shot === 'phone' ? (
              <div className="flex justify-center rounded-lg bg-background py-8">
                <div className="w-[220px] rounded-device bg-black p-1.5 shadow-product">
                  {/* eslint-disable-next-line @next/next/no-img-element -- next/image is unoptimised here (see next.config.mjs), so srcset is written by hand */}
                  <img src={phone.src} srcSet={srcSetOf(phone)} sizes="220px" alt={phone.alt} width={phone.width} height={phone.height} loading="lazy" decoding="async" className="h-auto w-full rounded-device-screen bg-white" />
                </div>
              </div>
            ) : (
              <ProductShot name={m.shot} sizes="(max-width: 1024px) 92vw, 600px" className="w-full" />
            )}
          </TabsPrimitive.Content>
        );
      })}
    </TabsPrimitive.Root>
  );
}
