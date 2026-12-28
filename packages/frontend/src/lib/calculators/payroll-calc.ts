/**
 * The public PF, ESI and salary calculators. Each rule here repeats the payroll engine's own rule so the free tools give
 * the same answer a JantaHR payroll run would:
 *  - PF and ESI: packages/backend/src/modules/payroll/engine/statutory.ts (calcPF, calcESI)
 *  - the labour codes' 50% wage rule: packages/backend/src/modules/payroll/engine/labour-code.ts (codeWages)
 *  - income tax: packages/backend/src/modules/payroll/engine/tax.ts (NEW_REGIME, oldRegimeConfig, computeTax)
 *  - professional tax: packages/backend/src/modules/core-hr/master-data.ts (PT_SLABS, PT_REVISIONS)
 *  - gratuity: packages/backend/src/modules/payroll/engine/statutory.ts (calcGratuity, GRATUITY_CAP)
 * No imports: the calculator pages and the unit tests both load this file. Change a rate in the engine, change it here.
 */

/** EPF wage ceiling from 17-Sep-2026 (Gazette S.O. 5109(E)); ₹15,000 before. */
export const PF_CEILING = 25000;
export const PF_CEILING_FROM = '17 September 2026';
export const ESI_WAGE_CEILING = 21000;

const r = Math.round;
const up = (n: number) => Math.ceil(n - 1e-9);
const clamp = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

export interface PfBreakup {
  pfWages: number;
  employeeEpf: number;
  employerEps: number;
  employerEpf: number;
  employerTotal: number;
  edli: number;
  adminCharges: number;
  /** Everything the employer pays for PF: 12% plus EDLI and admin charges. */
  employerCost: number;
}

/** EPF: 12% each side; the employer's 12% splits into 8.33% EPS (on wages up to the ceiling) and the rest to EPF. */
export function pf(wages: number, capAtCeiling = true): PfBreakup {
  const actual = clamp(wages);
  const pfWages = capAtCeiling ? Math.min(actual, PF_CEILING) : actual;
  const epsWages = Math.min(actual, PF_CEILING);
  const employeeEpf = r(pfWages * 0.12);
  const employerTotal = r(pfWages * 0.12);
  const employerEps = r(epsWages * 0.0833);
  const edli = r(epsWages * 0.005);
  const adminCharges = r(epsWages * 0.005);
  return { pfWages, employeeEpf, employerEps, employerEpf: employerTotal - employerEps, employerTotal, edli, adminCharges, employerCost: employerTotal + edli + adminCharges };
}

export interface EsiBreakup { covered: boolean; esiWages: number; employee: number; employer: number }

/** ESI: 0.75% employee and 3.25% employer on gross wages up to ₹21,000 a month, each rounded up to the next rupee. */
export function esi(grossWages: number): EsiBreakup {
  const w = clamp(grossWages);
  if (w <= 0 || w > ESI_WAGE_CEILING) return { covered: false, esiWages: w, employee: 0, employer: 0 };
  return { covered: true, esiWages: w, employee: up(w * 0.0075), employer: up(w * 0.0325) };
}

/** Labour codes (in force 21-Nov-2025): if allowances exceed half of pay, the excess counts as wages for PF. */
export function codeWages(basicDa: number, gross: number): { wages: number; topUp: number } {
  const b = clamp(basicDa);
  const total = Math.max(clamp(gross), b);
  const topUp = Math.max(0, r(total * 0.5 - b));
  return { wages: b + topUp, topUp };
}

// ---------- Professional tax (monthly-slab states, current slabs) ----------

type PtSlab = { to: number; amount: number; feb?: number };
const INF = Number.POSITIVE_INFINITY;

/** Slabs as in force for wage months from 1-Oct-2026. Maharashtra's are for men; women pay nothing up to ₹25,000. */
export const PT_STATES: Record<string, PtSlab[]> = {
  Karnataka: [{ to: 24999.99, amount: 0 }, { to: INF, amount: 200, feb: 300 }],
  Maharashtra: [{ to: 7500, amount: 0 }, { to: 10000, amount: 175 }, { to: INF, amount: 200, feb: 300 }],
  'West Bengal': [{ to: 20000, amount: 0 }, { to: 30000, amount: 100 }, { to: 50000, amount: 140 }, { to: 100000, amount: 170 }, { to: INF, amount: 208 }],
  Telangana: [{ to: 15000, amount: 0 }, { to: 20000, amount: 150 }, { to: INF, amount: 200 }],
  'Andhra Pradesh': [{ to: 15000, amount: 0 }, { to: 20000, amount: 150 }, { to: INF, amount: 200 }],
  Gujarat: [{ to: 12000, amount: 0 }, { to: INF, amount: 200 }],
  'Madhya Pradesh': [{ to: 18750, amount: 0 }, { to: 25000, amount: 125 }, { to: 33333, amount: 166, feb: 174 }, { to: INF, amount: 208, feb: 212 }],
  Assam: [{ to: 10000, amount: 0 }, { to: 15000, amount: 150 }, { to: 25000, amount: 180 }, { to: INF, amount: 208 }],
  Jharkhand: [{ to: 25000, amount: 0 }, { to: 41666, amount: 100 }, { to: 66666, amount: 150 }, { to: 83333, amount: 175 }, { to: INF, amount: 208 }],
};
export const NO_PT = 'No professional tax';
export const PT_OPTIONS = [...Object.keys(PT_STATES), NO_PT];

/** Professional tax for a year of equal months: eleven ordinary months and February. */
export function professionalTaxYear(state: string, monthlyGross: number): { monthly: number; annual: number } {
  const slabs = PT_STATES[state];
  if (!slabs || monthlyGross <= 0) return { monthly: 0, annual: 0 };
  const slab = slabs.find((s) => monthlyGross <= s.to) ?? slabs[slabs.length - 1];
  return { monthly: slab.amount, annual: slab.amount * 11 + (slab.feb ?? slab.amount) };
}

// ---------- Income tax ----------

type Slab = { from: number; to: number; rate: number };
interface Regime { slabs: Slab[]; standardDeduction: number; rebateLimit: number; rebateMax: number; marginalRelief: boolean; maxSurcharge: number }

const NEW_REGIME: Regime = {
  slabs: [
    { from: 0, to: 400000, rate: 0 }, { from: 400000, to: 800000, rate: 0.05 }, { from: 800000, to: 1200000, rate: 0.1 },
    { from: 1200000, to: 1600000, rate: 0.15 }, { from: 1600000, to: 2000000, rate: 0.2 }, { from: 2000000, to: 2400000, rate: 0.25 },
    { from: 2400000, to: INF, rate: 0.3 },
  ],
  standardDeduction: 75000, rebateLimit: 1200000, rebateMax: 60000, marginalRelief: true, maxSurcharge: 0.25,
};
const OLD_REGIME: Regime = {
  slabs: [{ from: 0, to: 250000, rate: 0 }, { from: 250000, to: 500000, rate: 0.05 }, { from: 500000, to: 1000000, rate: 0.2 }, { from: 1000000, to: INF, rate: 0.3 }],
  standardDeduction: 50000, rebateLimit: 500000, rebateMax: 12500, marginalRelief: false, maxSurcharge: 0.37,
};
const SURCHARGE = [{ above: 50000000, rate: 0.37 }, { above: 20000000, rate: 0.25 }, { above: 10000000, rate: 0.15 }, { above: 5000000, rate: 0.1 }];

const slabTax = (income: number, slabs: Slab[]) => slabs.reduce((t, s) => (income > s.from ? t + (Math.min(income, s.to) - s.from) * s.rate : t), 0);
const surchargeRate = (income: number, cap: number) => Math.min(SURCHARGE.find((s) => income > s.above)?.rate ?? 0, cap);

export type TaxRegime = 'NEW' | 'OLD';

/** Yearly income tax on salary for an employee under 60, with cess, the 87A rebate and surcharge relief. */
export function incomeTax(regime: TaxRegime, grossAnnual: number, oldRegimeDeductions = 0): { taxable: number; tax: number } {
  const cfg = regime === 'NEW' ? NEW_REGIME : OLD_REGIME;
  const taxable = Math.max(0, r(clamp(grossAnnual) - cfg.standardDeduction - (regime === 'OLD' ? clamp(oldRegimeDeductions) : 0)));
  const tax = slabTax(taxable, cfg.slabs);
  let rebate = 0;
  if (taxable <= cfg.rebateLimit) rebate = Math.min(tax, cfg.rebateMax);
  else if (cfg.marginalRelief && tax > taxable - cfg.rebateLimit) rebate = tax - (taxable - cfg.rebateLimit);
  const afterRebate = tax - rebate;
  let surcharge = 0;
  const rate = surchargeRate(taxable, cfg.maxSurcharge);
  if (rate) {
    const threshold = SURCHARGE.filter((s) => taxable > s.above)[0].above;
    const atThreshold = slabTax(threshold, cfg.slabs);
    surcharge = afterRebate * rate;
    const relief = afterRebate + surcharge - (atThreshold * (1 + surchargeRate(threshold, cfg.maxSurcharge)) + (taxable - threshold));
    if (relief > 0) surcharge = Math.max(0, surcharge - relief);
  }
  return { taxable, tax: r((afterRebate + surcharge) * 1.04) };
}

// ---------- CTC to in-hand ----------

export interface SalaryInput {
  /** Cost to company for a year, in rupees. */
  ctc: number;
  /** Basic + DA as a share of gross pay; the labour codes treat anything under 50% as 50% for PF. */
  basicShare: number;
  /** PF on wages capped at the ceiling (most companies) or on full wages. */
  pfCapped: boolean;
  /** Whether the CTC quoted includes gratuity (4.81% of basic). */
  gratuityInCtc: boolean;
  state: string;
  regime: TaxRegime;
  /** Old regime only: 80C investments besides employee PF (PF is counted automatically; both share the ₹1.5 lakh limit). */
  other80C: number;
}

export interface SalaryResult {
  grossMonthly: number;
  basicMonthly: number;
  employerPfMonthly: number;
  employerEsiMonthly: number;
  gratuityMonthly: number;
  employeePfMonthly: number;
  employeeEsiMonthly: number;
  ptMonthly: number;
  taxAnnual: number;
  taxMonthly: number;
  inHandMonthly: number;
  inHandAnnual: number;
}

/** Splits a CTC into gross pay and employer costs, then takes off the employee's deductions and income tax. */
export function inHand(input: SalaryInput): SalaryResult {
  const monthlyCtc = clamp(input.ctc) / 12;
  const share = Math.min(Math.max(input.basicShare, 0.3), 1);
  // gross pays for basic, allowances; the employer's PF, ESI and gratuity sit on top of it inside the CTC.
  const costOf = (gross: number) => {
    const basic = gross * share;
    const pfWages = codeWages(basic, gross).wages;
    const p = pf(pfWages, input.pfCapped);
    const e = esi(gross);
    const gratuity = input.gratuityInCtc ? basic * 0.0481 : 0;
    return { basic, p, e, gratuity, total: gross + p.employerTotal + e.employer + gratuity };
  };
  // the cost rises with gross, so a short bisection finds the gross that fits the CTC exactly
  let lo = 0, hi = monthlyCtc;
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (costOf(mid).total > monthlyCtc) hi = mid; else lo = mid; }
  const grossMonthly = r(lo);
  const c = costOf(grossMonthly);
  const pt = professionalTaxYear(input.state, grossMonthly);
  const oldDeductions = input.regime === 'OLD' ? Math.min(c.p.employeeEpf * 12 + clamp(input.other80C), 150000) + pt.annual : 0;
  const tax = incomeTax(input.regime, grossMonthly * 12, oldDeductions);
  const yearlyDeductions = (c.p.employeeEpf + c.e.employee) * 12 + pt.annual + tax.tax;
  const inHandAnnual = r(grossMonthly * 12 - yearlyDeductions);
  return {
    grossMonthly, basicMonthly: r(c.basic), employerPfMonthly: c.p.employerTotal, employerEsiMonthly: c.e.employer, gratuityMonthly: r(c.gratuity),
    employeePfMonthly: c.p.employeeEpf, employeeEsiMonthly: c.e.employee, ptMonthly: pt.monthly,
    taxAnnual: tax.tax, taxMonthly: r(tax.tax / 12), inHandMonthly: r(inHandAnnual / 12), inHandAnnual,
  };
}

/** Gratuity is capped at ₹20 lakh. */
export const GRATUITY_CAP = 2000000;

export interface GratuityResult { eligible: boolean; years: number; wages: number; topUp: number; amount: number; capped: boolean }

/**
 * Gratuity: (15 × last drawn wages × completed years) / 26, capped at ₹20 lakh. Wages are Basic + DA, topped up to half of
 * pay under the labour codes. More than 6 months in the last year counts as a full year. Permanent staff qualify after
 * 4 years and 240 days; fixed-term employees after 1 year (Code on Social Security, in force 21 November 2025).
 */
export function gratuity(basicDa: number, gross: number, yearsOfService: number, fixedTerm = false): GratuityResult {
  const w = codeWages(basicDa, gross);
  const y = clamp(yearsOfService);
  const whole = Math.floor(y);
  const years = y - whole > 0.5 ? whole + 1 : whole;
  const eligible = y >= (fixedTerm ? 1 : 4 + 240 / 365);
  const raw = eligible ? r((15 * w.wages * years) / 26) : 0;
  return { eligible, years, wages: w.wages, topUp: w.topUp, amount: Math.min(GRATUITY_CAP, raw), capped: raw > GRATUITY_CAP };
}

export interface FnfInput {
  basicDa: number; gross: number;
  /** Days worked in the last month that are not yet paid, and the days in that month. */
  unpaidDays: number; daysInMonth: number;
  encashableLeaveDays: number; yearsOfService: number; fixedTerm: boolean;
  /** Notice days not served, recovered at gross ÷ 30 a day. */
  noticeShortfallDays: number;
  otherDues: number; otherRecoveries: number;
}
export interface FnfResult { unpaidSalary: number; leaveEncashment: number; gratuity: GratuityResult; noticeRecovery: number; otherDues: number; otherRecoveries: number; net: number }

/**
 * Full and final settlement, mirroring computeFnF in packages/backend/src/modules/lifecycle/separation.service.ts:
 * leave encashment and gratuity on labour-code wages (Basic + DA topped up to half of pay), encashment at wages ÷ 30 a day,
 * notice shortfall recovered at gross ÷ 30 a day. Unpaid salary here is gross pro-rated for the days worked, before
 * PF, ESI, professional tax and TDS, which the payroll run deducts.
 */
export function fullAndFinal(i: FnfInput): FnfResult {
  const wages = codeWages(i.basicDa, i.gross).wages;
  const dim = Math.max(28, Math.min(31, i.daysInMonth || 30));
  const unpaidSalary = r((clamp(i.gross) * Math.min(dim, clamp(i.unpaidDays))) / dim);
  const leaveEncashment = Math.round((wages / 30) * clamp(i.encashableLeaveDays));
  const g = gratuity(i.basicDa, i.gross, i.yearsOfService, i.fixedTerm);
  const noticeRecovery = Math.round((clamp(i.gross) / 30) * clamp(i.noticeShortfallDays));
  const otherDues = r(clamp(i.otherDues));
  const otherRecoveries = r(clamp(i.otherRecoveries));
  const net = unpaidSalary + leaveEncashment + g.amount + otherDues - noticeRecovery - otherRecoveries;
  return { unpaidSalary, leaveEncashment, gratuity: g, noticeRecovery, otherDues, otherRecoveries, net };
}

export const rupees = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

/**
 * HRA exemption, mirroring hraExemption in packages/backend/src/modules/payroll/engine/tax.ts and the metro list in
 * tax-forms.ts: the least of HRA received, rent paid minus 10% of basic + DA, and 50% (metro) or 40% of basic + DA.
 * Old tax regime only; the new regime gives no HRA exemption.
 */
export const HRA_METROS_FROM_2026 = ['Delhi', 'Mumbai', 'Kolkata', 'Chennai', 'Bengaluru', 'Hyderabad', 'Pune', 'Ahmedabad'];
export interface HraResult { exempt: number; taxable: number; limits: { received: number; rentOverTenPercent: number; salaryShare: number }; metro: boolean }

export function hraExemption(hraReceived: number, basicDa: number, rentPaid: number, metro: boolean): HraResult {
  const received = Math.max(0, hraReceived);
  const rentOverTenPercent = Math.max(0, rentPaid - 0.1 * basicDa);
  const salaryShare = (metro ? 0.5 : 0.4) * Math.max(0, basicDa);
  const exempt = received <= 0 || rentPaid <= 0 ? 0 : Math.round(Math.max(0, Math.min(received, rentOverTenPercent, salaryShare)));
  return { exempt, taxable: Math.round(received) - exempt, limits: { received: Math.round(received), rentOverTenPercent: Math.round(rentOverTenPercent), salaryShare: Math.round(salaryShare) }, metro };
}
