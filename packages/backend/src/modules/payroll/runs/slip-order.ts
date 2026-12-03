/**
 * Payslip line order as Indian payslips print it: Basic, DA, HRA, other allowances, Special Allowance, then one-off pay
 * (bonus, arrears, encashment) and reimbursements last; deductions PF, ESI, PT, LWF, TDS, then loans and other recoveries.
 * Within a group the company's own component order (sortOrder) decides, then the name.
 */
export interface OrderableLine { name: string; abbr?: string | null; componentType?: string | null; sortOrder?: number | null }

const EARNING_RANK: Record<string, number> = { BASIC: 0, DA: 1, HRA: 2, ALLOWANCE: 3, ADDITIONAL: 6, REIMBURSEMENT: 7 };
const DEDUCTION_RANK: Record<string, number> = { PF: 0, VPF: 1, ESI: 2, PT: 3, LWF: 4, TDS: 5, LOAN: 6, ADDITIONAL: 7 };

const isSpecial = (l: OrderableLine) => l.abbr?.toUpperCase() === 'SPL' || /special allowance/i.test(l.name);

function earningRank(l: OrderableLine): number {
  if (isSpecial(l)) return 4; // the balancing allowance closes the fixed pay
  return EARNING_RANK[(l.componentType ?? '').toUpperCase()] ?? 5;
}

function deductionRank(l: OrderableLine): number {
  return DEDUCTION_RANK[(l.componentType ?? l.abbr ?? '').toUpperCase()] ?? DEDUCTION_RANK[(l.abbr ?? '').toUpperCase()] ?? 8;
}

function by(rank: (l: OrderableLine) => number) {
  return <T extends OrderableLine>(a: T, b: T) => rank(a) - rank(b) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name);
}

export const orderEarnings = <T extends OrderableLine>(lines: T[]): T[] => [...lines].sort(by(earningRank));
export const orderDeductions = <T extends OrderableLine>(lines: T[]): T[] => [...lines].sort(by(deductionRank));
