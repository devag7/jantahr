import { buildReport, currentState, istDate, istDayStart, istMonthStart, readSince, slotOf, slotState, SLOT_MS, SlotResult, tally } from './uptime';

const at = (iso: string) => new Date(iso).getTime();
const UP: SlotResult = { passed: 2, failed: 0 };
const DOWN: SlotResult = { passed: 1, failed: 1 };

/** Periods [fromIso, toIso) all set to `r`. */
function fill(map: Map<number, SlotResult>, fromIso: string, toIso: string, r: SlotResult) {
  for (let s = slotOf(at(fromIso)); s < slotOf(at(toIso)); s++) map.set(s, r);
  return map;
}

describe('slotState', () => {
  it('needs every target to pass for up; any failure is down; anything else is unknown', () => {
    expect(slotState({ passed: 2, failed: 0 })).toBe('up');
    expect(slotState({ passed: 0, failed: 1 })).toBe('down');
    expect(slotState({ passed: 1, failed: 1 })).toBe('down');
    expect(slotState({ passed: 1, failed: 0 })).toBe('unknown'); // one target never answered
    expect(slotState(undefined)).toBe('unknown'); // no check at all: never up
  });
});

describe('tally', () => {
  it('counts gaps as unknown and against uptime', () => {
    const m = new Map<number, SlotResult>([[10, UP], [11, UP], [13, DOWN]]); // 12 and 14 missing
    expect(tally(m, 10, 15)).toEqual({ up: 2, down: 1, unknown: 2, uptimePct: 40 });
  });
  it('has no percentage when nothing was measured', () => {
    expect(tally(new Map(), 5, 5)).toEqual({ up: 0, down: 0, unknown: 0, uptimePct: null });
  });
});

describe('IST calendar', () => {
  it('starts days and months at IST midnight (18:30 UTC the day before)', () => {
    expect(new Date(istDayStart(at('2026-12-04T18:29:59Z'))).toISOString()).toBe('2026-12-03T18:30:00.000Z');
    expect(new Date(istDayStart(at('2026-12-04T18:30:00Z'))).toISOString()).toBe('2026-12-04T18:30:00.000Z');
    expect(istDate(at('2026-11-30T18:30:00Z'))).toBe('2026-12-01');
    expect(istDate(at('2026-11-30T18:29:59Z'))).toBe('2026-11-30');
    expect(new Date(istMonthStart(at('2026-11-30T18:30:00Z'))).toISOString()).toBe('2026-11-30T18:30:00.000Z');
    expect(new Date(istMonthStart(at('2026-11-30T18:29:00Z'))).toISOString()).toBe('2026-10-31T18:30:00.000Z');
    expect(new Date(istMonthStart(at('2027-01-10T00:00:00Z'), -1)).toISOString()).toBe('2026-11-30T18:30:00.000Z'); // across a year
  });
  it('IST periods line up with UTC 5-minute periods', () => {
    expect((istDayStart(at('2026-12-04T10:00:00Z')) / SLOT_MS) % 1).toBe(0);
  });
});

describe('currentState', () => {
  const now = at('2026-12-04T10:07:00Z');
  const recent = new Date('2026-12-04T10:05:00Z');
  it('is up only when every target has a recent passing check', () => {
    expect(currentState([{ target: 'api', ok: true, checkedAt: recent }, { target: 'web', ok: true, checkedAt: recent }], now).state).toBe('up');
    expect(currentState([{ target: 'api', ok: true, checkedAt: recent }], now).state).toBe('unknown');
    expect(currentState([], now).state).toBe('unknown');
  });
  it('is down when any recent check failed', () => {
    expect(currentState([{ target: 'api', ok: false, checkedAt: recent }, { target: 'web', ok: true, checkedAt: recent }], now).state).toBe('down');
  });
  it('does not call old results current', () => {
    const old = new Date('2026-12-04T09:40:00Z');
    const s = currentState([{ target: 'api', ok: true, checkedAt: old }, { target: 'web', ok: true, checkedAt: old }], now);
    expect(s.state).toBe('unknown');
    expect(s.checks.every((c) => c.stale)).toBe(true);
    expect(s.checkedAt).toBeNull();
  });
});

describe('buildReport', () => {
  it('reports nothing before the first check: no back-filled days or months', () => {
    const r = buildReport({ results: new Map(), firstCheckAt: null, latest: [], now: new Date('2026-12-04T10:00:00Z') });
    expect(r.measuredSince).toBeNull();
    expect(r.month).toBeNull();
    expect(r.days).toEqual([]);
    expect(r.current.state).toBe('unknown');
  });

  it('measures from the first check, leaves out the period in progress and counts gaps as unknown', () => {
    const now = new Date('2026-12-04T10:02:00Z'); // the 10:00 period is still running
    const m = fill(new Map(), '2026-12-04T09:00:00Z', '2026-12-04T10:00:00Z', UP); // 12 periods
    m.delete(slotOf(at('2026-12-04T09:30:00Z'))); // a gap (Supabase down)
    m.set(slotOf(at('2026-12-04T09:35:00Z')), DOWN);
    m.set(slotOf(at('2026-12-04T10:00:00Z')), UP); // in progress, not counted
    const r = buildReport({ results: m, firstCheckAt: new Date('2026-12-04T09:00:20Z'), latest: [], now });
    expect(r.measuredSince).toBe('2026-12-04T09:00:00.000Z');
    expect(r.month).toMatchObject({ label: 'December 2026', from: '2026-12-04T09:00:00.000Z', to: '2026-12-04T10:00:00.000Z', up: 10, down: 1, unknown: 1 });
    expect(r.month!.uptimePct).toBeCloseTo((10 / 12) * 100, 6);
    expect(r.previousMonth).toBeNull(); // nothing was measured in November
    expect(r.days).toEqual([{ date: '2026-12-04', up: 10, down: 1, unknown: 1, uptimePct: (10 / 12) * 100 }]);
  });

  it('splits days and months at IST midnight', () => {
    // first check 23:00 IST on 30 Nov (17:30 UTC); now 01:00 IST on 1 Dec (19:30 UTC)
    const m = fill(new Map(), '2026-11-30T17:30:00Z', '2026-11-30T19:30:00Z', UP);
    const r = buildReport({ results: m, firstCheckAt: new Date('2026-11-30T17:30:00Z'), latest: [], now: new Date('2026-11-30T19:30:00Z') });
    expect(r.previousMonth).toMatchObject({ label: 'November 2026', up: 12, down: 0, unknown: 0, uptimePct: 100 });
    expect(r.month).toMatchObject({ label: 'December 2026', from: '2026-11-30T18:30:00.000Z', up: 12, uptimePct: 100 });
    expect(r.days.map((d) => [d.date, d.up])).toEqual([['2026-11-30', 12], ['2026-12-01', 12]]);
  });

  it('a whole day with no data is 0% measured uptime, not missing', () => {
    const now = new Date('2026-12-06T00:00:00Z');
    const m = fill(new Map(), '2026-12-03T18:30:00Z', '2026-12-04T18:30:00Z', UP); // 4 Dec IST fully up, 5 Dec IST nothing
    const r = buildReport({ results: m, firstCheckAt: new Date('2026-12-03T18:30:00Z'), latest: [], now });
    const dec5 = r.days.find((d) => d.date === '2026-12-05')!;
    expect(dec5).toMatchObject({ up: 0, down: 0, unknown: 288, uptimePct: 0 });
    expect(r.days.find((d) => d.date === '2026-12-04')).toMatchObject({ up: 288, uptimePct: 100 });
  });

  it('shows at most the requested number of days', () => {
    const now = new Date('2026-12-04T10:00:00Z');
    const r = buildReport({ results: new Map(), firstCheckAt: new Date('2026-01-01T00:00:00Z'), latest: [], now, days: 3 });
    expect(r.days.map((d) => d.date)).toEqual(['2026-12-02', '2026-12-03', '2026-12-04']);
  });
});

describe('readSince', () => {
  it('reaches back to the previous IST month or the oldest day shown, whichever is earlier', () => {
    expect(readSince(new Date('2026-12-04T10:00:00Z'), 3).toISOString()).toBe('2026-10-31T18:30:00.000Z');
    expect(readSince(new Date('2026-12-04T10:00:00Z'), 90).toISOString()).toBe('2026-09-05T18:30:00.000Z');
  });
});
