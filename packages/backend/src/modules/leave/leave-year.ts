import { addDays, utcDate } from '../../common/utils/dates';

/**
 * A company's leave year starts on the 1st of `startMonth`: 1 for January-December (the default), 4 for April-March.
 * A leave year is named by the calendar year it starts in: with April starts, "2026" runs 1 Apr 2026 to 31 Mar 2027.
 *
 * Allocations are always found by the dates they cover, never by a computed start date, because the year a company
 * switched pattern is longer than twelve months (its current year is stretched to the day before the new pattern
 * begins; see CompanyService.setLeaveYear).
 */
export const LEAVE_YEAR_STARTS = [1, 4] as const;
export type LeaveYearStart = (typeof LEAVE_YEAR_STARTS)[number];

/** The leave year containing `date`. */
export function leaveYearOf(startMonth: number, date: Date): number {
  return date.getUTCMonth() + 1 >= startMonth ? date.getUTCFullYear() : date.getUTCFullYear() - 1;
}

/** First and last day of leave year `year`. */
export function leaveYearBounds(startMonth: number, year: number): { from: Date; to: Date } {
  const from = utcDate(year, startMonth, 1);
  return { from, to: addDays(utcDate(year + 1, startMonth, 1), -1) };
}

/** The first day on or after `date` on which a leave year of this pattern starts. */
export function nextLeaveYearStart(startMonth: number, date: Date): Date {
  const y = leaveYearOf(startMonth, date);
  const start = utcDate(y, startMonth, 1);
  return start.getTime() === date.getTime() ? start : utcDate(y + 1, startMonth, 1);
}

/** Month starts (UTC midnight) from `from` up to and including the month of `until`, never past `to`. */
export function monthStartsBetween(from: Date, to: Date, until: Date): Date[] {
  const out: Date[] = [];
  let m = utcDate(from.getUTCFullYear(), from.getUTCMonth() + 1, 1);
  while (m <= to && m <= until) {
    out.push(m);
    m = utcDate(m.getUTCFullYear(), m.getUTCMonth() + 2, 1);
  }
  return out;
}

export const LEAVE_YEAR_LABEL: Record<LeaveYearStart, string> = { 1: 'January to December', 4: 'April to March' };
