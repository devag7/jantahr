/**
 * Uptime maths for the public status page and the Enterprise SLA. Pure: no I/O, unit tested (uptime.spec.ts).
 *
 * Time is cut into 5-minute periods aligned to the Unix epoch (IST is UTC+5:30, a whole number of periods, so the
 * periods also start on IST's :00, :05 …). Each period gets one state from the checks sent in it
 * (supabase/sql/uptime-probe.sql sends one per target at the start of every period):
 *  - down: at least one check failed
 *  - up: every target has a passing check
 *  - unknown: anything else, including no check at all (the probe runs inside Supabase, so a Supabase outage leaves
 *    no rows). Unknown is never counted as up.
 * Uptime = up periods ÷ all periods measured, so a period without data counts against us, as in the SLA.
 * Measuring starts with the period of the first recorded check; nothing before it is reported, and the period in
 * progress is left out until it ends.
 */

export const SLOT_MS = 5 * 60_000;
export const IST_OFFSET_MS = (5 * 60 + 30) * 60_000;
export const DAY_MS = 24 * 60 * 60_000;
/** What the probe checks every 5 minutes: GET /api/health (API and database) and GET / (web app). */
export const PROBE_TARGETS = ['api', 'web'] as const;
/** A target's latest check older than this no longer describes "now". */
export const CURRENT_MAX_AGE_MS = 15 * 60_000;
export const HISTORY_DAYS = 90;

export type SlotState = 'up' | 'down' | 'unknown';
/** Distinct targets that passed and failed in one period, keyed by period number (epoch ms ÷ SLOT_MS). */
export interface SlotResult { passed: number; failed: number }
export interface Tally { up: number; down: number; unknown: number; /** 0–100, null when nothing was measured */ uptimePct: number | null }
export interface DayTally extends Tally { date: string }
export interface PeriodTally extends Tally { label: string; from: string; to: string }
export interface LatestCheck { target: string; checkedAt: Date; ok: boolean }

export interface StatusReport {
  generatedAt: string;
  /** Start of the first measured period; null until the probe has recorded a check. */
  measuredSince: string | null;
  slotMinutes: number;
  targets: readonly string[];
  current: { state: SlotState; checkedAt: string | null; checks: { target: string; ok: boolean; checkedAt: string; stale: boolean }[] };
  month: PeriodTally | null;
  previousMonth: PeriodTally | null;
  days: DayTally[];
}

export const slotOf = (ms: number) => Math.floor(ms / SLOT_MS);

export function slotState(r: SlotResult | undefined, expected: number = PROBE_TARGETS.length): SlotState {
  if (!r) return 'unknown';
  if (r.failed > 0) return 'down';
  return r.passed >= expected ? 'up' : 'unknown';
}

const pct = (up: number, total: number) => (total ? (up / total) * 100 : null);

/** Counts periods [fromSlot, toSlot). */
export function tally(results: Map<number, SlotResult>, fromSlot: number, toSlot: number, expected: number = PROBE_TARGETS.length): Tally {
  let up = 0, down = 0, unknown = 0;
  for (let s = fromSlot; s < toSlot; s++) {
    const st = slotState(results.get(s), expected);
    if (st === 'up') up++; else if (st === 'down') down++; else unknown++;
  }
  return { up, down, unknown, uptimePct: pct(up, up + down + unknown) };
}

/** UTC instant of the IST midnight on or before `ms`. */
export const istDayStart = (ms: number) => Math.floor((ms + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS;
/** IST calendar date of `ms`, as YYYY-MM-DD. */
export const istDate = (ms: number) => new Date(ms + IST_OFFSET_MS).toISOString().slice(0, 10);

/** UTC instant of the IST midnight that starts the month containing `ms`, moved `add` months. */
export function istMonthStart(ms: number, add = 0): number {
  const ist = new Date(ms + IST_OFFSET_MS);
  return Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() + add, 1) - IST_OFFSET_MS;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthLabel = (startMs: number) => { const d = new Date(startMs + IST_OFFSET_MS); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

/** The state right now, from each target's latest recorded check. */
export function currentState(latest: LatestCheck[], now: number, targets: readonly string[] = PROBE_TARGETS): StatusReport['current'] {
  const checks = latest
    .filter((c) => targets.includes(c.target))
    .map((c) => ({ target: c.target, ok: c.ok, checkedAt: c.checkedAt.toISOString(), stale: now - c.checkedAt.getTime() > CURRENT_MAX_AGE_MS }));
  const fresh = checks.filter((c) => !c.stale);
  const state: SlotState = fresh.some((c) => !c.ok) ? 'down'
    : targets.every((t) => fresh.some((c) => c.target === t && c.ok)) ? 'up' : 'unknown';
  const newest = fresh.map((c) => c.checkedAt).sort().pop() ?? null;
  return { state, checkedAt: newest, checks };
}

/**
 * The status page's figures. `results` holds every period with a recorded check since at least the start of the
 * previous IST month or the oldest day shown, whichever is earlier; `firstCheckAt` is the earliest recorded check.
 */
export function buildReport(input: { results: Map<number, SlotResult>; firstCheckAt: Date | null; latest: LatestCheck[]; now: Date; days?: number; targets?: readonly string[] }): StatusReport {
  const now = input.now.getTime();
  const targets = input.targets ?? PROBE_TARGETS;
  const expected = targets.length;
  const report: StatusReport = {
    generatedAt: input.now.toISOString(), measuredSince: null, slotMinutes: SLOT_MS / 60_000, targets,
    current: currentState(input.latest, now, targets), month: null, previousMonth: null, days: [],
  };
  if (!input.firstCheckAt) return report;

  const firstSlot = slotOf(input.firstCheckAt.getTime());
  const endSlot = slotOf(now); // the period in progress is not counted yet
  if (firstSlot >= endSlot) return { ...report, measuredSince: new Date(firstSlot * SLOT_MS).toISOString() };
  report.measuredSince = new Date(firstSlot * SLOT_MS).toISOString();

  const period = (startMs: number, endMs: number): PeriodTally | null => {
    const from = Math.max(slotOf(startMs), firstSlot);
    const to = Math.min(slotOf(endMs), endSlot);
    if (from >= to) return null;
    return { label: monthLabel(startMs), from: new Date(from * SLOT_MS).toISOString(), to: new Date(to * SLOT_MS).toISOString(), ...tally(input.results, from, to, expected) };
  };
  report.month = period(istMonthStart(now), istMonthStart(now, 1));
  report.previousMonth = period(istMonthStart(now, -1), istMonthStart(now));

  const today = istDayStart(now);
  for (let i = (input.days ?? HISTORY_DAYS) - 1; i >= 0; i--) {
    const start = today - i * DAY_MS;
    const from = Math.max(slotOf(start), firstSlot);
    const to = Math.min(slotOf(start + DAY_MS), endSlot);
    if (from >= to) continue;
    report.days.push({ date: istDate(start), ...tally(input.results, from, to, expected) });
  }
  return report;
}

/** How far back the API must read for buildReport: the earlier of the previous month's start and the oldest day shown. */
export const readSince = (now: Date, days = HISTORY_DAYS) =>
  new Date(Math.min(istMonthStart(now.getTime(), -1), istDayStart(now.getTime()) - (days - 1) * DAY_MS));
