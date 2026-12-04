import { PayrollRunService } from './payroll-run.service';

/**
 * Approve and reopen against a small in-memory store: approval must settle exactly the loans and claims a slip recorded,
 * and reopening must undo exactly that, however long after approval it happens.
 */
type Row = Record<string, any>;
const dec = (n: number) => ({ toString: () => String(n), valueOf: () => n }) as unknown as number;

function store() {
  const t: Record<string, Row[]> = { payrollEntry: [], salarySlip: [], employeeLoan: [], expenseClaim: [], employee: [], notification: [] };
  const match = (r: Row, where: Row = {}): boolean => Object.entries(where).every(([k, v]) => {
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      if ('in' in v) return v.in.includes(r[k]);
      if ('gt' in v) return Number(r[k]) > v.gt;
      if ('lte' in v || 'gte' in v) return (v.lte === undefined || r[k] <= v.lte) && (v.gte === undefined || r[k] >= v.gte);
      return match(r[k] ?? {}, v);
    }
    return r[k] === v;
  });
  const model = (name: string) => ({
    findFirst: async ({ where }: Row) => t[name].find((r) => match(r, where)) ?? null,
    findUnique: async ({ where }: Row) => t[name].find((r) => match(r, where)) ?? null,
    findMany: async ({ where }: Row = {}) => t[name].filter((r) => match(r, where)),
    update: async ({ where, data }: Row) => { const r = t[name].find((x) => match(x, where))!; Object.assign(r, data, { updatedAt: new Date() }); return r; },
    updateMany: async ({ where, data }: Row) => { const rs = t[name].filter((x) => match(x, where)); rs.forEach((r) => Object.assign(r, data, { updatedAt: new Date() })); return { count: rs.length }; },
    createMany: async ({ data }: Row) => { t[name].push(...data); return { count: data.length }; },
  });
  const prisma: any = Object.fromEntries(Object.keys(t).map((k) => [k, model(k)]));
  prisma.$transaction = async (cb: (tx: unknown) => Promise<unknown>) => cb(prisma);
  return { t, prisma };
}

const user = { userId: 'u1', companyId: 'c1' } as any;
const end = new Date('2026-12-31');

function seed(opts: { postings: unknown; slipHasLoanLine?: boolean; slipHasReimb?: boolean }) {
  const { t, prisma } = store();
  t.payrollEntry.push({ id: 'run', companyId: 'c1', status: 'GENERATED', month: 12, year: 2026, updatedAt: new Date() });
  t.employee.push({ id: 'e1', userId: 'eu1' });
  t.salarySlip.push({
    id: 's1', employeeId: 'e1', payrollEntryId: 'run', endDate: end, netPay: dec(50000), loanDeduction: dec(opts.slipHasLoanLine === false ? 0 : 3000), postings: opts.postings,
    updatedAt: new Date(), employee: { employeeCode: 'EMP001' },
    earnings: opts.slipHasReimb === false ? [] : [{ salaryComponent: { abbr: 'REIMB' } }],
    deductions: opts.slipHasLoanLine === false ? [] : [{ salaryComponent: { abbr: 'LOAN' } }],
  });
  // the loan this slip recovers: final instalment is smaller than the EMI
  t.employeeLoan.push({ id: 'loan', employeeId: 'e1', status: 'ACTIVE', principal: dec(10000), emi: dec(3500), outstanding: dec(3000), paidInstallments: 2, totalInstallments: 3, startDate: new Date('2026-09-01'), updatedAt: new Date('2026-11-01') });
  // an older loan, already closed: must never be touched
  t.employeeLoan.push({ id: 'old', employeeId: 'e1', status: 'CLOSED', principal: dec(6000), emi: dec(1000), outstanding: dec(0), paidInstallments: 6, totalInstallments: 6, startDate: new Date('2025-01-01'), updatedAt: new Date('2025-07-01') });
  t.expenseClaim.push({ id: 'cl1', employeeId: 'e1', status: 'APPROVED', reimbursedAt: null, updatedAt: new Date('2026-12-01') });
  t.expenseClaim.push({ id: 'paidLongAgo', employeeId: 'e1', status: 'REIMBURSED', reimbursedAt: new Date('2026-06-30'), updatedAt: new Date('2026-06-30') });
  const svc = new PayrollRunService(prisma, { slipView: (s: unknown) => s } as any);
  return { t, svc };
}

const snapshot = (t: Record<string, Row[]>) => JSON.stringify({
  loans: t.employeeLoan.map((l) => [l.id, Number(l.outstanding), l.paidInstallments, l.status]),
  claims: t.expenseClaim.map((c) => [c.id, c.status]),
});

describe('payroll approve / reopen postings', () => {
  const recorded = { loans: [{ id: 'loan', amount: 3000 }], claimIds: ['cl1'] };

  it('approve settles exactly the recorded loan and claim', async () => {
    const { t, svc } = seed({ postings: recorded });
    await svc.approve(user, 'run');
    const loan = t.employeeLoan.find((l) => l.id === 'loan')!;
    expect([Number(loan.outstanding), loan.paidInstallments, loan.status]).toEqual([0, 3, 'CLOSED']);
    expect(t.expenseClaim.find((c) => c.id === 'cl1')!.status).toBe('REIMBURSED');
    expect(t.salarySlip[0].postings.applied.loans[0]).toMatchObject({ id: 'loan', amount: 3000, prevOutstanding: 3000, prevPaidInstallments: 2, prevStatus: 'ACTIVE' });
  });

  it('reopen days later restores the short final instalment exactly, and leaves the closed loan and old claims alone', async () => {
    const { t, svc } = seed({ postings: recorded });
    const before = snapshot(t);
    await svc.approve(user, 'run');
    t.payrollEntry[0].updatedAt = new Date(Date.now() - 5 * 86400e3); // reopened five days after approval
    await svc.reopen(user, 'run');
    expect(snapshot(t)).toBe(before);
    expect(t.salarySlip[0].postings).toEqual(recorded);
  });

  it('approve → reopen → approve ends in the same state as one approve', async () => {
    const a = seed({ postings: recorded });
    await a.svc.approve(user, 'run');
    const b = seed({ postings: recorded });
    await b.svc.approve(user, 'run');
    await b.svc.reopen(user, 'run');
    await b.svc.approve(user, 'run');
    expect(snapshot(b.t)).toBe(snapshot(a.t));
  });

  it('refuses to approve when a recorded claim was already paid by another run', async () => {
    const { t, svc } = seed({ postings: recorded });
    t.expenseClaim.find((c) => c.id === 'cl1')!.status = 'REIMBURSED';
    await expect(svc.approve(user, 'run')).rejects.toThrow(/Generate the run again/);
  });

  it('refuses to approve when a recorded loan was closed by hand after generation', async () => {
    const { t, svc } = seed({ postings: recorded });
    t.employeeLoan.find((l) => l.id === 'loan')!.status = 'CANCELLED';
    await expect(svc.approve(user, 'run')).rejects.toThrow(/Generate the run again/);
  });

  it('a slip with no loan line or reimbursement settles nothing (legacy slip without postings)', async () => {
    const { t, svc } = seed({ postings: null, slipHasLoanLine: false, slipHasReimb: false });
    const before = snapshot(t);
    await svc.approve(user, 'run');
    expect(snapshot(t)).toBe(before);
  });

  it('a run approved by the old code reopens by time window: only records changed at approval are reversed', async () => {
    const { t, svc } = seed({ postings: null });
    // state the old approve left: same transaction as the run update
    const approvedAt = new Date('2026-12-02T10:00:00Z');
    Object.assign(t.payrollEntry[0], { status: 'APPROVED', updatedAt: approvedAt });
    Object.assign(t.employeeLoan.find((l) => l.id === 'loan')!, { outstanding: dec(0), paidInstallments: 3, status: 'CLOSED', updatedAt: new Date(approvedAt.getTime() + 200) });
    Object.assign(t.expenseClaim.find((c) => c.id === 'cl1')!, { status: 'REIMBURSED', reimbursedAt: new Date(approvedAt.getTime() + 300) });
    t.salarySlip[0].status = 'APPROVED';
    await svc.reopen(user, 'run');
    const loan = t.employeeLoan.find((l) => l.id === 'loan')!;
    expect([Number(loan.outstanding), loan.paidInstallments, loan.status]).toEqual([3000, 2, 'ACTIVE']);
    expect(t.expenseClaim.find((c) => c.id === 'cl1')!.status).toBe('APPROVED');
    const old = t.employeeLoan.find((l) => l.id === 'old')!;
    expect([Number(old.outstanding), old.paidInstallments, old.status]).toEqual([0, 6, 'CLOSED']);
    expect(t.expenseClaim.find((c) => c.id === 'paidLongAgo')!.status).toBe('REIMBURSED');
  });

  it('a run that was approved once cannot be deleted after a reopen', async () => {
    const { t, svc } = seed({ postings: recorded });
    await svc.approve(user, 'run');
    expect(t.payrollEntry[0].approvedAt).toBeInstanceOf(Date);
    await svc.reopen(user, 'run');
    expect(t.payrollEntry[0].status).toBe('GENERATED');
    await expect(svc.deleteRun(user, 'run')).rejects.toThrow(/approved once/);
  });
});
