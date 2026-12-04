import type { Tone } from '@/ui/kit';
import type { AppraisalStatus, Goal } from '@/types/performance';
import { isoDate } from '@/lib/format';

/** A goal's approval state in words a person reads at a glance. */
export const GOAL_STATUS: Record<Goal['status'], { label: string; tone: Tone }> = {
  PENDING: { label: 'Waiting for approval', tone: 'warning' },
  APPROVED: { label: 'Approved', tone: 'success' },
  REJECTED: { label: 'Not approved', tone: 'danger' },
};

/** Where an appraisal is, from the employee's side. */
export const REVIEW_STATUS: Record<AppraisalStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: 'Not started', tone: 'neutral' },
  SELF_REVIEW: { label: 'Your self-review is open', tone: 'warning' },
  MANAGER_REVIEW: { label: 'With your manager', tone: 'accent' },
  HR_REVIEW: { label: 'With HR', tone: 'accent' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
};

/** The steps a review goes through, for the progress line on a review. */
export const REVIEW_STEPS: { status: AppraisalStatus; label: string }[] = [
  { status: 'SELF_REVIEW', label: 'You' }, { status: 'MANAGER_REVIEW', label: 'Manager' }, { status: 'HR_REVIEW', label: 'HR' }, { status: 'COMPLETED', label: 'Done' },
];

/** A goal's period is over (it ends before today). */
export const ended = (g: Goal, today = isoDate(new Date())) => g.endDate.slice(0, 10) < today;

/** Goals that still count today: not turned down and their period not over. */
export const runningGoals = (goals: Goal[], today = isoDate(new Date())) => goals.filter((g) => g.status !== 'REJECTED' && !ended(g, today));

/** Weight of the goals running today, to show against the 100% limit. */
export function weightNow(goals: Goal[], today = isoDate(new Date())): number {
  return runningGoals(goals, today).reduce((n, g) => n + Number(g.weightage || 0), 0);
}

/** End of the Indian financial year that `d` falls in (31 March), the usual end of a goal period. */
export function financialYearEnd(d = new Date()): string {
  const y = d.getMonth() >= 3 ? d.getFullYear() + 1 : d.getFullYear();
  return `${y}-03-31`;
}
