import type { Entitlements } from '../../billing/entitlements';

type PlanState = Pick<Entitlements, 'edition' | 'plan' | 'status'>;

/**
 * Whether the company may leave the "Made with JantaHR" line off its payslips: only on a paid plan it is paying for.
 * Free and a running trial always keep the line; a paid plan in its grace period or notice period still counts as paid.
 */
export const canHidePayslipCredit = (e: PlanState): boolean => e.edition === 'cloud' && e.plan !== 'FREE' && e.status !== 'TRIALING';

/** The line goes on cloud payslips only (self-hosted never has it), unless a paid company switched it off. */
export const showPayslipCredit = (e: PlanState, hide: boolean): boolean => e.edition === 'cloud' && !(hide && canHidePayslipCredit(e));
