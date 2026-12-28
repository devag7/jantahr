/**
 * The paid plan and billing cycle picked on /pricing (?plan=STANDARD|PROFESSIONAL&cycle=MONTHLY|ANNUAL), carried
 * through sign-up (email link or Google) so the new owner opens Billing with them already picked. No imports: the
 * sign-up code and the tests both load it.
 */
export const SIGNUP_PLANS = ['STANDARD', 'PROFESSIONAL'] as const;
export type SignupPlan = (typeof SIGNUP_PLANS)[number];
export interface PlanChoice { plan: SignupPlan; cycle: 'MONTHLY' | 'ANNUAL' }

/** The choice in a query string or a stored value; null unless it names a paid plan. A missing cycle is yearly, as on /pricing. */
export function planChoice(plan: unknown, cycle: unknown): PlanChoice | null {
  if (!SIGNUP_PLANS.includes(plan as SignupPlan)) return null;
  return { plan: plan as SignupPlan, cycle: cycle === 'MONTHLY' ? 'MONTHLY' : 'ANNUAL' };
}
export const planChoiceFrom = (q: { get(name: string): string | null }) => planChoice(q.get('plan'), q.get('cycle'));
/** Billing with the chosen plan and cycle already picked; null when nothing was chosen. */
export const billingPathFor = (c: PlanChoice | null) => (c ? `/hr/billing?plan=${c.plan}&cycle=${c.cycle}` : null);
/** /signup again, keeping the plan and cycle the person came for. */
export const signupPathFor = (c: PlanChoice | null) => (c ? `/signup?plan=${c.plan}&cycle=${c.cycle}` : '/signup');
