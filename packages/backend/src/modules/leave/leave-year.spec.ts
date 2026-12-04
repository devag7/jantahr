import { yearPortions } from './leave-application.service';
import { leaveYearBounds, leaveYearOf, monthStartsBetween, nextLeaveYearStart } from './leave-year';

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe('leave year: January-December stays as it was', () => {
  it('bounds and the year a date falls in', () => {
    expect(leaveYearBounds(1, 2026)).toEqual({ from: d('2026-01-01'), to: d('2026-12-31') });
    expect(leaveYearOf(1, d('2026-03-31'))).toBe(2026);
    expect(leaveYearOf(1, d('2026-12-31'))).toBe(2026);
  });
  it('a leave across 31 Dec splits; one across 31 Mar does not', () => {
    expect(yearPortions({ countedDates: ['2026-12-31', '2027-01-01'] }, d('2026-12-31'), 2, null, 1).map((p) => [p.year, p.days])).toEqual([[2026, 1], [2027, 1]]);
    expect(yearPortions({ countedDates: ['2027-03-31', '2027-04-01'] }, d('2027-03-31'), 2, null, 1)).toHaveLength(1);
  });
});

describe('leave year: April-March', () => {
  it('a year is named by the calendar year it starts in', () => {
    expect(leaveYearBounds(4, 2026)).toEqual({ from: d('2026-04-01'), to: d('2027-03-31') });
    expect(leaveYearOf(4, d('2027-03-31'))).toBe(2026);
    expect(leaveYearOf(4, d('2027-04-01'))).toBe(2027);
    expect(leaveYearOf(4, d('2026-12-04'))).toBe(2026);
  });
  it('the next year start on or after a date', () => {
    expect(nextLeaveYearStart(4, d('2027-01-01'))).toEqual(d('2027-04-01'));
    expect(nextLeaveYearStart(4, d('2027-04-01'))).toEqual(d('2027-04-01'));
    expect(nextLeaveYearStart(1, d('2027-04-01'))).toEqual(d('2028-01-01'));
  });
  it('earned leave months run April to March, up to the current month', () => {
    const { from, to } = leaveYearBounds(4, 2026);
    expect(monthStartsBetween(from, to, d('2026-06-15')).map((m) => m.toISOString().slice(0, 7))).toEqual(['2026-04', '2026-05', '2026-06']);
    expect(monthStartsBetween(from, to, d('2030-01-01'))).toHaveLength(12);
    expect(monthStartsBetween(from, to, d('2026-03-01'))).toHaveLength(0);
  });
  it('a leave across 31 Mar splits, charged to each year on its first day; one across 31 Dec does not', () => {
    const parts = yearPortions({ countedDates: ['2027-03-30', '2027-03-31', '2027-04-01'] }, d('2027-03-30'), 3, null, 4);
    expect(parts).toEqual([{ year: 2026, days: 2, onDate: d('2027-03-30') }, { year: 2027, days: 1, onDate: d('2027-04-01') }]);
    expect(yearPortions({ countedDates: ['2026-12-31', '2027-01-01'] }, d('2026-12-31'), 2, null, 4)).toHaveLength(1);
  });
});
