import type { FeatureKey, PlanDef } from '@/types/billing';
import { PLANS } from './plans.generated';

/** Whole rupees from paise, with Indian digit grouping: 1,20,000. */
export const formatRupees = (paise: number) => `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;

/** The first plan, in price order, that includes a feature: how a module is labelled ("Standard", "Professional"). */
export const lowestPlanWith = (feature: FeatureKey): PlanDef | undefined => PLANS.find((p) => p.features.includes(feature));

/** Payroll and statutory work are free for the smallest companies (FREE_PAYROLL_FEATURES in the backend plans). */
const FREE_PAYROLL_FEATURES: FeatureKey[] = ['payroll', 'statutory'];
/** The employee count up to which the Free plan includes a feature, or null when it does not. */
export const freeUpTo = (feature: FeatureKey): number | null => {
  const free = PLANS.find((p) => p.key === 'FREE');
  return free?.freePayrollMax && FREE_PAYROLL_FEATURES.includes(feature) && !free.features.includes(feature) ? free.freePayrollMax : null;
};
