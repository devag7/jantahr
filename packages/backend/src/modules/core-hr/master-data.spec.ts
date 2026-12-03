import { calcPT } from '../payroll/engine/statutory';
import { ptSeedRows } from './master-data';

/** Mirrors the payroll run: slabs in force for the wage month, latest effectiveFrom wins. */
function slabsFor(state: string, monthStart: string, monthEnd: string) {
  const versions = ptSeedRows().filter((r) => r.state === state && r.effectiveFrom <= monthEnd && (r.effectiveTo === null || r.effectiveTo >= monthStart));
  const latest = versions.map((v) => v.effectiveFrom).sort().pop();
  return versions.filter((v) => v.effectiveFrom === latest);
}

describe('West Bengal professional tax (1607-F.T., from 1-Oct-2026)', () => {
  const sep = slabsFor('West Bengal', '2026-09-01', '2026-09-30');
  const oct = slabsFor('West Bengal', '2026-10-01', '2026-10-31');

  it('keeps the old schedule up to September 2026', () => {
    expect(calcPT(sep, 12000, 9)).toBe(110);
    expect(calcPT(sep, 20000, 9)).toBe(130);
    expect(calcPT(sep, 45000, 9)).toBe(200);
  });

  it('applies the new salaried slabs from October 2026', () => {
    expect(calcPT(oct, 12000, 10)).toBe(0);
    expect(calcPT(oct, 20000, 10)).toBe(0);
    expect(calcPT(oct, 20000.01, 10)).toBe(100);
    expect(calcPT(oct, 30000, 10)).toBe(100);
    expect(calcPT(oct, 45000, 10)).toBe(140);
    expect(calcPT(oct, 100000, 10)).toBe(170);
    expect(calcPT(oct, 150000, 10)).toBe(208);
  });

  it('closes the old rows the day before and leaves other states alone', () => {
    const wb = ptSeedRows().filter((r) => r.state === 'West Bengal');
    expect(wb.filter((r) => r.effectiveFrom === '2025-04-01').every((r) => r.effectiveTo === '2026-09-30')).toBe(true);
    expect(wb.filter((r) => r.effectiveFrom === '2026-10-01').every((r) => r.effectiveTo === null)).toBe(true);
    expect(ptSeedRows().filter((r) => r.state === 'Odisha').every((r) => r.effectiveTo === '2026-03-31')).toBe(true);
    expect(ptSeedRows().filter((r) => r.state === 'Karnataka').every((r) => r.effectiveTo === null)).toBe(true);
  });
});
