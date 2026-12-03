import type { Hue } from '@/lib/hues';
import type { ApplicantStage } from '@/types/recruitment';

/** Pipeline order. Rejected is kept out of the board and counted under it. */
export const STAGES: ApplicantStage[] = ['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER', 'HIRED', 'REJECTED'];
export const BOARD_STAGES = STAGES.filter((s) => s !== 'REJECTED');

export const STAGE_LABEL: Record<ApplicantStage, string> = {
  APPLIED: 'Applied', SCREENING: 'Screening', INTERVIEW: 'Interview', OFFER: 'Offer', HIRED: 'Hired', REJECTED: 'Rejected',
};

/** Stage identity hues for the funnel bar and column dots (data, not status: docs/design-system.md "Identity hues"). */
export const STAGE_HUE: Record<Exclude<ApplicantStage, 'REJECTED'>, Hue> = {
  APPLIED: 'cobalt', SCREENING: 'amber', INTERVIEW: 'violet', OFFER: 'teal', HIRED: 'emerald',
};

/** Whole days since an ISO date, for "applied 3 days ago". */
export function daysSince(iso: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - Date.parse(iso)) / 86_400_000));
}

export function ago(iso: string): string {
  const d = daysSince(iso);
  return d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
}
