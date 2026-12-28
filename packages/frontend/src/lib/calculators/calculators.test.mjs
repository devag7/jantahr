// The public calculators must give the payroll engine's answer. These tests load the engine's own files and compare. `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PF_CEILING, codeWages, esi, inHand, incomeTax, pf, professionalTaxYear } from './payroll-calc.ts';
import { calcESI, calcPF, pfCeilingForMonth } from '../../../../backend/src/modules/payroll/engine/statutory.ts';
import { codeWages as engineCodeWages } from '../../../../backend/src/modules/payroll/engine/labour-code.ts';
import { computeTax } from '../../../../backend/src/modules/payroll/engine/tax.ts';

const WAGES = [0, 8000, 12500, 15000, 18000, 21000, 21001, 24999, 25000, 25001, 32000, 47500, 90000, 250000];

test('PF ceiling matches the engine for wage months from October 2026', () => {
  assert.equal(PF_CEILING, pfCeilingForMonth(2026, 12));
  assert.equal(PF_CEILING, pfCeilingForMonth(2026, 10));
});

test('pf matches calcPF, capped and on full wages', () => {
  for (const w of WAGES.filter((x) => x > 0)) {
    for (const cap of [true, false]) {
      const mine = pf(w, cap);
      const engine = calcPF(w, PF_CEILING, cap);
      for (const k of ['pfWages', 'employeeEpf', 'employerEps', 'employerEpf', 'employerTotal', 'edli', 'adminCharges']) assert.equal(mine[k], engine[k], `${k} at ₹${w}, cap ${cap}`);
    }
  }
});

test('pf: ₹25,000 basic gives ₹3,000 each side and ₹2,083 to EPS', () => {
  const p = pf(25000);
  assert.deepEqual([p.employeeEpf, p.employerTotal, p.employerEps, p.employerEpf], [3000, 3000, 2083, 917]);
  assert.equal(p.employerCost, 3000 + 125 + 125);
});

test('esi matches calcESI, including the ₹21,000 ceiling and rounding up', () => {
  for (const w of WAGES) {
    const mine = esi(w);
    const engine = calcESI(w);
    assert.equal(mine.covered, engine.applicable, `covered at ₹${w}`);
    assert.equal(mine.employee, engine.employee, `employee at ₹${w}`);
    assert.equal(mine.employer, engine.employer, `employer at ₹${w}`);
  }
  assert.deepEqual([esi(15001).employee, esi(15001).employer], [113, 488]);
});

test('codeWages matches the labour-code rule', () => {
  for (const [basic, gross] of [[10000, 40000], [20000, 40000], [30000, 40000], [0, 15000], [12000, 12000]]) {
    assert.equal(codeWages(basic, gross).wages, engineCodeWages(basic, gross).wages, `basic ${basic}, gross ${gross}`);
  }
});

test('incomeTax matches computeTax in both regimes, across the rebate edge and surcharge bands', () => {
  for (const income of [0, 300000, 700000, 1275000, 1276000, 1300000, 1500000, 2500000, 6000000, 12000000, 30000000]) {
    assert.equal(incomeTax('NEW', income).tax, computeTax({ regime: 'NEW', grossAnnualIncome: income }).totalTax, `new regime at ₹${income}`);
    assert.equal(incomeTax('OLD', income, 150000).tax, computeTax({ regime: 'OLD', grossAnnualIncome: income, deductions: { section80C: 150000 } }).totalTax, `old regime at ₹${income}`);
  }
  assert.equal(incomeTax('NEW', 1275000).tax, 0);
});

test('professional tax: Karnataka ₹200 a month and ₹300 in February, nothing under ₹25,000', () => {
  assert.deepEqual(professionalTaxYear('Karnataka', 40000), { monthly: 200, annual: 2500 });
  assert.deepEqual(professionalTaxYear('Karnataka', 24000), { monthly: 0, annual: 0 });
  assert.deepEqual(professionalTaxYear('No professional tax', 90000), { monthly: 0, annual: 0 });
});

test('inHand: the parts add back up to the CTC, and take-home is gross less deductions', () => {
  const base = { basicShare: 0.5, pfCapped: true, gratuityInCtc: false, state: 'Karnataka', regime: 'NEW', other80C: 0 };
  for (const ctc of [240000, 600000, 1200000, 2400000]) {
    for (const gratuityInCtc of [false, true]) {
      const s = inHand({ ...base, ctc, gratuityInCtc });
      const parts = (s.grossMonthly + s.employerPfMonthly + s.employerEsiMonthly + s.gratuityMonthly) * 12;
      assert.ok(Math.abs(parts - ctc) <= 24, `CTC ₹${ctc}: parts ${parts}`);
      const yearly = (s.employeePfMonthly + s.employeeEsiMonthly) * 12 + professionalTaxYear('Karnataka', s.grossMonthly).annual + s.taxAnnual;
      assert.equal(s.inHandAnnual, s.grossMonthly * 12 - yearly);
    }
  }
});

test('inHand: ₹12 lakh CTC in Bengaluru, new regime, PF capped', () => {
  const s = inHand({ ctc: 1200000, basicShare: 0.5, pfCapped: true, gratuityInCtc: false, state: 'Karnataka', regime: 'NEW', other80C: 0 });
  assert.equal(s.employerPfMonthly, 3000);
  assert.equal(s.grossMonthly, 97000);
  assert.equal(s.employeePfMonthly, 3000);
  assert.equal(s.employeeEsiMonthly, 0);
  assert.equal(s.taxAnnual, computeTax({ regime: 'NEW', grossAnnualIncome: 97000 * 12 }).totalTax);
});

test('gratuity matches calcGratuity, for permanent and fixed-term staff', async () => {
  const { gratuity } = await import('./payroll-calc.ts');
  const { calcGratuity, GRATUITY_CAP } = await import('../../../../backend/src/modules/payroll/engine/statutory.ts');
  for (const wages of [15000, 25000, 60000, 400000]) {
    for (const years of [0.9, 1, 1.4, 4.5, 4.6, 4 + 240 / 365, 4.66, 4.7, 5, 7.4, 7.6, 30]) {
      for (const fixedTerm of [false, true]) {
        const mine = gratuity(wages, wages, years, fixedTerm);
        const engine = calcGratuity(wages, years, { fixedTerm });
        assert.equal(mine.eligible, engine.eligible, `eligible at ₹${wages}, ${years}y, fixedTerm ${fixedTerm}`);
        assert.equal(mine.amount, engine.amount, `amount at ₹${wages}, ${years}y, fixedTerm ${fixedTerm}`);
      }
    }
  }
  assert.equal(gratuity(400000, 400000, 30).amount, GRATUITY_CAP);
});

test('gratuity: ₹30,000 basic for 10 years is ₹1,73,077; allowances over half of pay raise the wage', async () => {
  const { gratuity } = await import('./payroll-calc.ts');
  assert.equal(gratuity(30000, 30000, 10).amount, 173077);
  const g = gratuity(20000, 60000, 10);
  assert.equal(g.wages, 30000);
  assert.equal(g.topUp, 10000);
  assert.equal(g.amount, 173077);
});

test('hraExemption matches the engine and its metro list', async () => {
  const { hraExemption, HRA_METROS_FROM_2026 } = await import('./payroll-calc.ts');
  const { hraExemption: engineHra } = await import('../../../../backend/src/modules/payroll/engine/tax.ts');
  const { hraMetros } = await import('../../../../backend/src/modules/payroll/engine/tax-forms.ts');
  assert.deepEqual([...HRA_METROS_FROM_2026].sort(), [...hraMetros(2026)].sort());
  for (const basicDa of [0, 120000, 360000, 480000, 900000]) {
    for (const hra of [0, 60000, 240000, 400000]) {
      for (const rent of [0, 30000, 60000, 300000, 600000]) {
        for (const metro of [true, false]) {
          assert.equal(hraExemption(hra, basicDa, rent, metro).exempt, engineHra({ hraReceived: hra, basicPlusDa: basicDa, rentPaid: rent, metro }), `${basicDa}/${hra}/${rent}/${metro}`);
        }
      }
    }
  }
  const r = hraExemption(240000, 480000, 300000, false);
  assert.equal(r.exempt, 192000);
  assert.equal(r.taxable, 48000);
});

test('fullAndFinal follows the F&F screen: encashment and gratuity on code wages, notice at gross ÷ 30', async () => {
  const { fullAndFinal } = await import('./payroll-calc.ts');
  const r = fullAndFinal({ basicDa: 15000, gross: 45000, daysInMonth: 30, unpaidDays: 10, encashableLeaveDays: 10, yearsOfService: 6, fixedTerm: false, noticeShortfallDays: 15, otherDues: 1000, otherRecoveries: 2000 });
  assert.equal(r.unpaidSalary, 15000);
  assert.equal(r.leaveEncashment, 7500); // wages topped up to 22,500
  assert.equal(r.gratuity.amount, Math.round((15 * 22500 * 6) / 26));
  assert.equal(r.noticeRecovery, 22500);
  assert.equal(r.net, 15000 + 7500 + r.gratuity.amount + 1000 - 22500 - 2000);
  assert.equal(fullAndFinal({ basicDa: 30000, gross: 50000, daysInMonth: 31, unpaidDays: 40, encashableLeaveDays: -3, yearsOfService: 2, fixedTerm: false, noticeShortfallDays: 0, otherDues: 0, otherRecoveries: 0 }).unpaidSalary, 50000);
});

test('gratuity: permanent staff qualify from exactly 4 years and 240 days', async () => {
  const { gratuity } = await import('./payroll-calc.ts');
  assert.equal(gratuity(30000, 30000, 4 + 239 / 365).eligible, false);
  assert.equal(gratuity(30000, 30000, 4 + 240 / 365).eligible, true);
  assert.equal(gratuity(30000, 30000, 4 + 240 / 365).years, 5);
  assert.equal(gratuity(30000, 30000, 1, true).years, 1);
});
