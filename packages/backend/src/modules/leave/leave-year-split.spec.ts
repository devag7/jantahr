import { yearPortions } from './leave-application.service';

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe('leave across 31 December is charged to each year', () => {
  it('a single-year leave is one part on its from-date, unchanged', () => {
    expect(yearPortions({ countedDates: ['2026-12-01', '2026-12-02'] }, d('2026-12-01'), 2)).toEqual([{ year: 2026, days: 2, onDate: d('2026-12-01') }]);
  });

  it('29 Dec to 2 Jan: December days from this year, January days from next year', () => {
    const parts = yearPortions({ countedDates: ['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'] }, d('2026-12-29'), 5);
    expect(parts).toEqual([{ year: 2026, days: 3, onDate: d('2026-12-29') }, { year: 2027, days: 2, onDate: d('2027-01-01') }]);
  });

  it('a half day on 2 January counts 0.5 in the new year', () => {
    const parts = yearPortions({ countedDates: ['2026-12-31', '2027-01-01', '2027-01-02'] }, d('2026-12-31'), 2.5, '2027-01-02');
    expect(parts.map((p) => [p.year, p.days])).toEqual([[2026, 1], [2027, 1.5]]);
  });

  it('the parts always add up to the days stored on the application', () => {
    const parts = yearPortions({ countedDates: ['2026-12-31', '2027-01-01'] }, d('2026-12-31'), 3);
    expect(parts.reduce((t, p) => t + p.days, 0)).toBe(3);
  });
});
