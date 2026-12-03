/**
 * The public status page's data: GET /status on the API (packages/backend/src/modules/status/uptime.ts holds the maths
 * and the meaning of each field). Pure: no imports, unit tested
 * (status.test.mjs). status.ts fetches it.
 */
export type SlotState = 'up' | 'down' | 'unknown';
export interface Tally { up: number; down: number; unknown: number; uptimePct: number | null }
export interface DayTally extends Tally { date: string }
export interface PeriodTally extends Tally { label: string; from: string; to: string }
export interface StatusReport {
  generatedAt: string;
  measuredSince: string | null;
  slotMinutes: number;
  targets: string[];
  current: { state: SlotState; checkedAt: string | null; checks: { target: string; ok: boolean; checkedAt: string; stale: boolean }[] };
  month: PeriodTally | null;
  previousMonth: PeriodTally | null;
  days: DayTally[];
}

/** The SLA's commitment and service-credit steps (Enterprise only, /legal/sla). */
export const SLA_TARGET = 99.9;
export const SLA_CREDITS: { below: number; credit: number }[] = [{ below: 99.9, credit: 10 }, { below: 99.0, credit: 25 }, { below: 95.0, credit: 50 }];

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isTally = (v: unknown): v is Tally => {
  const t = v as Tally | null;
  return !!t && isNum(t.up) && isNum(t.down) && isNum(t.unknown) && (t.uptimePct === null || isNum(t.uptimePct));
};
const isPeriod = (v: unknown): v is PeriodTally | null => v === null || (isTally(v) && typeof (v as PeriodTally).label === 'string');

/** The report, or null when the answer is not one: a wrong shape must not render as "up". */
export function parseStatus(json: unknown): StatusReport | null {
  const r = json as StatusReport | null;
  if (!r || typeof r !== 'object' || typeof r.generatedAt !== 'string') return null;
  if (!r.current || !['up', 'down', 'unknown'].includes(r.current.state) || !Array.isArray(r.current.checks)) return null;
  if (!(r.measuredSince === null || typeof r.measuredSince === 'string')) return null;
  if (!isPeriod(r.month) || !isPeriod(r.previousMonth)) return null;
  if (!Array.isArray(r.days) || !r.days.every((d) => isTally(d) && typeof d.date === 'string')) return null;
  return r;
}

/** 99.95%: rounded down, so a figure is never shown higher than measured. */
export function formatPct(p: number | null): string {
  if (p === null) return 'No data';
  if (p >= 100) return '100%';
  return `${(Math.floor(p * 100) / 100).toFixed(2)}%`;
}

/** 0 min, 45 min, 2 h 5 min. */
export function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** How a day's bar is drawn: every period up, some down, or gaps in the data only. */
export function dayTone(d: Tally): 'up' | 'minor' | 'major' | 'gap' {
  if (d.down > 0) return d.uptimePct !== null && d.uptimePct >= 99 ? 'minor' : 'major';
  return d.unknown > 0 ? 'gap' : 'up';
}

/** The credit a month's uptime earns an Enterprise customer under the SLA, in percent of that month's fee. */
export function slaCredit(uptimePct: number | null): number {
  if (uptimePct === null) return 0;
  return SLA_CREDITS.filter((s) => uptimePct < s.below).reduce((max, s) => Math.max(max, s.credit), 0);
}
