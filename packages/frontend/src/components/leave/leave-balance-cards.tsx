import { Card } from '@/components/ui/card';
import { HUE, leaveHue } from '@/lib/hues';
import { cn } from '@/lib/utils';
import type { LeaveBalance } from '@/types/leave';

/** Share of the allocation still available, for the bar (0 when nothing is allocated). */
const left = (b: LeaveBalance) => (b.allocated ? Math.max(0, Math.min(100, (b.available / b.allocated) * 100)) : 0);

function Bar({ b, className }: { b: LeaveBalance; className?: string }) {
  const h = HUE[leaveHue(b.leaveType)];
  return (
    <div className={cn('h-1.5 overflow-hidden rounded-full', h.soft, className)} role="img" aria-label={`${b.available} of ${b.allocated} days available`}>
      <div className={cn('h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none', h.fill)} style={{ width: `${left(b)}%` }} />
    </div>
  );
}

/**
 * Leave page: one card per leave kind, its hue on the dot, the number and the bar (the same hue as in the Android app),
 * so a balance is recognised at a glance. The bar shows what is left, not what was used.
 */
export function LeaveBalanceCards({ balances }: { balances: LeaveBalance[] }) {
  const visible = balances.filter((b) => !b.isLWP);
  if (!visible.length) return <p className="text-caption text-muted-foreground">No leave allocated yet.</p>;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {visible.map((b) => {
        const h = HUE[leaveHue(b.leaveType)];
        return (
          <Card key={b.leaveTypeId} className="px-5 py-4">
            <p className="flex items-center gap-2 text-caption font-semibold"><span className={cn('h-2 w-2 rounded-full', h.fill)} aria-hidden />{b.leaveType}</p>
            <p className="mt-2 flex items-baseline gap-1.5"><span className={cn('text-tagline font-semibold leading-none tabular-nums', h.text)}>{b.available}</span><span className="text-fine text-muted-foreground">of {b.allocated} days left</span></p>
            <Bar b={b} className="mt-3" />
            <p className="mt-2 text-fine text-muted-foreground">{b.used} used{b.pending ? ` · ${b.pending} pending` : ''}{b.carryForwarded ? ` · ${b.carryForwarded} carried over` : ''}</p>
          </Card>
        );
      })}
    </div>
  );
}

/** Compact list for Home: a row per leave kind with its hue, a short bar and the days left. */
export function LeaveBalanceTable({ balances }: { balances: LeaveBalance[] }) {
  const visible = balances.filter((b) => !b.isLWP);
  if (!visible.length) return <p className="px-6 py-3 text-caption text-muted-foreground">No leave allocated yet.</p>;
  return (
    <ul className="divide-y">
      {visible.map((b) => {
        const h = HUE[leaveHue(b.leaveType)];
        return (
          <li key={b.leaveTypeId} className="grid grid-cols-[minmax(0,1fr)_6rem_auto] items-center gap-4 px-6 py-2.5 text-caption">
            <span className="flex min-w-0 items-center gap-2"><span className={cn('h-2 w-2 shrink-0 rounded-full', h.fill)} aria-hidden /><span className="truncate">{b.leaveType}</span>{b.pending ? <span className="shrink-0 text-fine text-muted-foreground">{b.pending} pending</span> : null}</span>
            <Bar b={b} />
            <span className="w-16 text-right tabular-nums"><span className="font-semibold">{b.available}</span><span className="text-fine text-muted-foreground"> / {b.allocated}</span></span>
          </li>
        );
      })}
    </ul>
  );
}
