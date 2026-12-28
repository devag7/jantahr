import { CORE_FEATURES, FEATURES, FeatureKey, FREE_PAYROLL_FEATURES, PAST_DUE_GRACE_DAYS, PLANS, PlanKey, TRIAL_PLAN } from './plans';

export interface SubscriptionLike {
  plan: PlanKey;
  status: 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'HALTED' | 'CANCELLED' | 'EXPIRED';
  seats: number;
  trialEndsAt: Date | null;
  /** For a plan bought during the trial (TRIALING with a paid plan): the day it starts and is first charged. */
  currentPeriodStart?: Date | null;
  currentPeriodEnd: Date | null;
  lapsedPlan: PlanKey | null;
  updatedAt?: Date;
}

export interface Entitlements {
  edition: 'self_hosted' | 'cloud';
  plan: PlanKey | 'SELF_HOSTED';
  status: SubscriptionLike['status'] | 'SELF_HOSTED';
  features: FeatureKey[];
  /** Features that were paid for earlier: readable, but no new writes. */
  readOnlyFeatures: FeatureKey[];
  /** Maximum active employees; null = unlimited */
  seatLimit: number | null;
  trialEndsAt: Date | null;
  notice: string | null;
  /** A plan bought during the free trial that starts when the trial ends; null otherwise. */
  upcomingPlan: PlanKey | null;
  /** Modules a Super Admin switched off for the company (Settings > Modules); never in `features`. */
  disabledModules: FeatureKey[];
}

const ALL = Object.keys(FEATURES) as FeatureKey[];

export function selfHostedEntitlements(): Entitlements {
  return { edition: 'self_hosted', plan: 'SELF_HOSTED', status: 'SELF_HOSTED', features: ALL, readOnlyFeatures: [], seatLimit: null, trialEndsAt: null, notice: null, upcomingPlan: null, disabledModules: [] };
}

const days = (n: number) => n * 86_400_000;

/**
 * Free plan for small companies: payroll and statutory work while active employees are within `freePayrollMax`.
 * Above it they turn read-only (past runs stay visible) until the company upgrades. Unknown headcount = not added.
 */
function withFreePayroll(e: Entitlements, activeEmployees: number | null): Entitlements {
  const max = PLANS.FREE.freePayrollMax;
  if (e.plan !== 'FREE' || max === null || activeEmployees === null) return e;
  if (activeEmployees <= max) {
    return { ...e, features: [...new Set([...e.features, ...FREE_PAYROLL_FEATURES])], readOnlyFeatures: e.readOnlyFeatures.filter((f) => !FREE_PAYROLL_FEATURES.includes(f)) };
  }
  return {
    ...e,
    readOnlyFeatures: [...new Set([...e.readOnlyFeatures, ...FREE_PAYROLL_FEATURES])],
    notice: e.notice ?? `Free payroll covers up to ${max} employees and you have ${activeEmployees}. Payroll is read-only until you choose a plan.`,
  };
}

/** What a cloud tenant may use right now. Pure: every branch is unit tested. */
export function resolveEntitlements(sub: SubscriptionLike | null, now = new Date(), activeEmployees: number | null = null): Entitlements {
  return withFreePayroll(resolvePlan(sub, now), activeEmployees);
}

function resolvePlan(sub: SubscriptionLike | null, now: Date): Entitlements {
  const base = { edition: 'cloud' as const, trialEndsAt: sub?.trialEndsAt ?? null, upcomingPlan: null as PlanKey | null, disabledModules: [] as FeatureKey[] };
  const free = (lapsed: PlanKey | null, notice: string | null): Entitlements => ({
    ...base, plan: 'FREE', status: sub?.status ?? 'ACTIVE', features: CORE_FEATURES,
    readOnlyFeatures: lapsed ? PLANS[lapsed].features.filter((f) => !CORE_FEATURES.includes(f)) : [],
    seatLimit: PLANS.FREE.maxEmployees, notice,
  });
  const paid = (plan: PlanKey, seats: number | null, notice: string | null): Entitlements => ({
    ...base, plan, status: sub!.status, features: PLANS[plan].features, readOnlyFeatures: [], seatLimit: plan === 'FREE' ? PLANS.FREE.maxEmployees : seats, notice,
  });
  if (!sub) return free(null, null);

  switch (sub.status) {
    case 'TRIALING': {
      // a plan bought during the trial: the trial runs to its end, then the plan bought (its first charge is on the way)
      const bought = sub.plan !== 'FREE' ? sub.plan : null;
      if (sub.trialEndsAt && sub.trialEndsAt > now) {
        const left = Math.ceil((sub.trialEndsAt.getTime() - now.getTime()) / days(1));
        const trial = `Free trial of ${PLANS[TRIAL_PLAN].name}: ${left} day${left === 1 ? '' : 's'} left`;
        if (!bought) return paid(TRIAL_PLAN, null, trial);
        return { ...paid(TRIAL_PLAN, null, `${trial}. Your ${PLANS[bought].name} plan starts on ${(sub.currentPeriodStart ?? sub.trialEndsAt).toISOString().slice(0, 10)}.`), upcomingPlan: bought };
      }
      if (bought) return paid(bought, sub.seats, null);
      return free(TRIAL_PLAN, 'Your free trial has ended. Choose a plan to keep using payroll and the other paid modules.');
    }
    case 'ACTIVE':
      return paid(sub.plan, sub.plan === 'FREE' ? PLANS.FREE.maxEmployees : sub.seats, null);
    case 'PAST_DUE': {
      const since = sub.currentPeriodEnd ?? sub.updatedAt ?? now;
      if (now.getTime() - since.getTime() <= days(PAST_DUE_GRACE_DAYS)) return paid(sub.plan, sub.seats, 'Your last payment failed. Update your payment method to avoid interruption.');
      return free(sub.plan, 'Your subscription is unpaid. Paid modules are read-only until the payment goes through.');
    }
    case 'CANCELLED':
      if (sub.currentPeriodEnd && sub.currentPeriodEnd > now) return paid(sub.plan, sub.seats, `Your subscription ends on ${sub.currentPeriodEnd.toISOString().slice(0, 10)}.`);
      return free(sub.lapsedPlan ?? sub.plan, 'Your subscription has ended. Paid modules are read-only.');
    case 'HALTED':
    case 'EXPIRED':
    default:
      // a trial that ran out without a purchase is not an "inactive subscription": say what happened and what to do
      if (sub.plan === 'FREE' && sub.trialEndsAt && sub.trialEndsAt <= now) return free(sub.lapsedPlan, 'Your free trial has ended. Choose a plan to switch paid modules back on; your data is kept.');
      return free(sub.lapsedPlan ?? (sub.plan === 'FREE' ? null : sub.plan), 'Your subscription is inactive. Paid modules are read-only.');
  }
}

/** Removes switched-off modules from what the company may use (and from what stays readable after a lapse). */
export function withDisabledModules(e: Entitlements, disabled: FeatureKey[]): Entitlements {
  if (!disabled.length) return e;
  return { ...e, features: e.features.filter((f) => !disabled.includes(f)), readOnlyFeatures: e.readOnlyFeatures.filter((f) => !disabled.includes(f)), disabledModules: disabled };
}
