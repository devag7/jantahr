import { AttendanceService, crossesMidnight } from './attendance.service';

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
/** An instant at IST wall-clock time. */
const ist = (iso: string, hhmm: string) => new Date(`${iso}T${hhmm}:00+05:30`);
const night = { startTime: '22:00', endTime: '06:00', allowCheckOutAfterMinutes: 0 };
const dayShift = { startTime: '09:30', endTime: '18:30', allowCheckOutAfterMinutes: 0 };

function svc(shiftOn: (date: Date) => typeof night) {
  const shifts = { shiftFor: async (_c: string, _e: string, date: Date) => shiftOn(date) };
  return new AttendanceService({} as any, {} as any, shifts as any, {} as any, {} as any);
}

describe('night shifts stay on one work day', () => {
  it('knows which shifts run past midnight', () => {
    expect(crossesMidnight(night)).toBe(true);
    expect(crossesMidnight(dayShift)).toBe(false);
    expect(crossesMidnight(null)).toBe(false);
  });

  it('a 06:05 check-out closes the shift that started at 22:00 the day before', async () => {
    const s = svc(() => night);
    expect(await s.workDateOf('c', 'e', ist('2026-12-04', '22:01'))).toEqual(day('2026-12-04'));
    expect(await s.workDateOf('c', 'e', ist('2026-12-05', '06:05'))).toEqual(day('2026-12-04'));
    // four hours after the shift end the next work day begins
    expect(await s.workDateOf('c', 'e', ist('2026-12-05', '10:30'))).toEqual(day('2026-12-05'));
  });

  it('day shifts still split at midnight', async () => {
    const s = svc(() => dayShift);
    expect(await s.workDateOf('c', 'e', ist('2026-12-05', '00:30'))).toEqual(day('2026-12-05'));
    const w = await s.workWindow('c', 'e', day('2026-12-05'));
    expect([w.start, w.end]).toEqual([ist('2026-12-05', '00:00'), ist('2026-12-06', '00:00')]);
  });

  it('the day after a night shift starts once the night shift has closed', async () => {
    // night shift on the 4th, day shift on the 5th
    const s = svc((d) => (d.getUTCDate() === 4 ? night : dayShift) as typeof night);
    const w = await s.workWindow('c', 'e', day('2026-12-05'));
    expect(w.start).toEqual(ist('2026-12-05', '10:00'));
  });

  it('workDayOf agrees with workDateOf and workWindow, and reads each shift once', async () => {
    const patterns: ((d: Date) => typeof night)[] = [() => night, () => dayShift, (d) => (d.getUTCDate() === 4 ? night : dayShift), (d) => (d.getUTCDate() === 5 ? night : dayShift)];
    for (const shiftOn of patterns) {
      for (const at of ['2026-12-04T22:01', '2026-12-05T00:30', '2026-12-05T06:05', '2026-12-05T10:30', '2026-12-05T23:59', '2026-12-06T09:59']) {
        const [iso, hhmm] = at.split('T');
        const asked: string[] = [];
        const s = svc((d) => { asked.push(d.toISOString()); return shiftOn(d); });
        const got = await s.workDayOf('c', 'e', ist(iso, hhmm));
        expect(new Set(asked).size).toBe(asked.length);
        const date = await s.workDateOf('c', 'e', ist(iso, hhmm));
        expect(got).toEqual({ date, ...(await s.workWindow('c', 'e', date)), shift: shiftOn(date) });
      }
    }
  });
});
