import { LeaveBalanceService } from './leave-balance.service';

/**
 * Next year's allocation is created on 1 January with the carried days of that moment. A December leave approved or
 * cancelled after that must move the carried days with it.
 */
type Row = Record<string, any>;
const Y = 2026;
const jan = (y: number) => new Date(Date.UTC(y, 0, 1));
const dec31 = (y: number) => new Date(Date.UTC(y, 11, 31));

function setup(opts: { cap: number | null; used: number; carried: number; nextUsed?: number; isCarryForward?: boolean; noCurrent?: boolean; opening?: boolean }) {
  const allocs: Row[] = [
    { id: 'cur', employeeId: 'e', leaveTypeId: 'el', fromDate: jan(Y), toDate: dec31(Y), totalLeavesAllocated: 15, usedLeaves: opts.used, carryForwardedLeaves: 0 },
    { id: 'next', employeeId: 'e', leaveTypeId: 'el', fromDate: jan(Y + 1), toDate: dec31(Y + 1), totalLeavesAllocated: 15 + opts.carried, usedLeaves: opts.nextUsed ?? 0, carryForwardedLeaves: opts.carried },
  ];
  if (opts.noCurrent) allocs.shift();
  const ledger: Row[] = opts.opening ? [{ employeeId: 'e', leaveTypeId: 'el', transactionType: 'OPENING_BALANCE', fromDate: jan(Y + 1) }] : [];
  const within = (a: Row, where: Row) => (!where.fromDate || (where.fromDate.lte ? a.fromDate <= where.fromDate.lte : +a.fromDate === +where.fromDate))
    && (!where.toDate || a.toDate >= where.toDate.gte) && (!where.usedLeaves || a.usedLeaves > where.usedLeaves.gt)
    && a.employeeId === where.employeeId && a.leaveTypeId === where.leaveTypeId;
  const tx: any = {
    leaveType: { findUnique: async () => ({ id: 'el', isCarryForward: opts.isCarryForward ?? true, maxCarryForwardDays: opts.cap }) },
    leaveAllocation: {
      findMany: async ({ where }: Row) => allocs.filter((a) => within(a, where)),
      findFirst: async ({ where }: Row) => allocs.find((a) => within(a, where)) ?? null,
      update: async ({ where, data }: Row) => {
        const a = allocs.find((x) => x.id === where.id)!;
        for (const [k, v] of Object.entries(data)) a[k] = typeof v === 'object' && v ? a[k] + ((v as Row).increment ?? -(v as Row).decrement) : v;
        return a;
      },
    },
    leaveLedgerEntry: {
      create: async ({ data }: Row) => ledger.push(data),
      findFirst: async ({ where }: Row) => ledger.find((l) => l.transactionType === where.transactionType && +l.fromDate === +where.fromDate) ?? null,
    },
  };
  const svc = new LeaveBalanceService({} as any);
  const next = () => allocs[allocs.length - 1];
  return { svc, tx, next, ledger };
}

const dec = new Date(Date.UTC(Y, 11, 22));

describe('carry-forward follows late December changes', () => {
  it('a December leave approved in January lowers the carried days', async () => {
    const { svc, tx, next, ledger } = setup({ cap: null, used: 5, carried: 10 });
    await svc.consume(tx, 'e', 'el', 2, dec, false);
    expect([next().carryForwardedLeaves, next().totalLeavesAllocated]).toEqual([8, 23]);
    expect(ledger.filter((l) => l.transactionType === 'CARRY_FORWARD').map((l) => l.leaves)).toEqual([-2]);
  });

  it('cancelling it again restores them, and the ledger nets to zero', async () => {
    const { svc, tx, next, ledger } = setup({ cap: null, used: 5, carried: 10 });
    await svc.consume(tx, 'e', 'el', 2, dec, false);
    await svc.refund(tx, 'e', 'el', 2, dec);
    expect([next().carryForwardedLeaves, next().totalLeavesAllocated]).toEqual([10, 25]);
    expect(ledger.filter((l) => l.transactionType === 'CARRY_FORWARD').reduce((s, l) => s + l.leaves, 0)).toBe(0);
  });

  it('nothing changes while the balance stays above the carry-forward cap', async () => {
    const { svc, tx, next, ledger } = setup({ cap: 5, used: 2, carried: 5 });
    await svc.consume(tx, 'e', 'el', 3, dec, false);
    expect([next().carryForwardedLeaves, next().totalLeavesAllocated]).toEqual([5, 20]);
    expect(ledger.some((l) => l.transactionType === 'CARRY_FORWARD')).toBe(false);
  });

  it('days already taken next year are kept even when the reduced carry makes the balance negative', async () => {
    const { svc, tx, next } = setup({ cap: null, used: 5, carried: 10, nextUsed: 24 });
    await svc.consume(tx, 'e', 'el', 4, dec, false);
    expect([next().carryForwardedLeaves, next().totalLeavesAllocated, next().usedLeaves]).toEqual([6, 21, 24]);
  });

  it('leave types that do not carry forward are left alone', async () => {
    const { svc, tx, next } = setup({ cap: null, used: 5, carried: 0, isCarryForward: false });
    await svc.consume(tx, 'e', 'el', 2, dec, false);
    expect(next().carryForwardedLeaves).toBe(0);
  });

  it('no allocation in the old year (company moved in later): next year is left as it was', async () => {
    const { svc, tx, next } = setup({ cap: null, used: 0, carried: 7, noCurrent: true });
    await svc.resyncCarryForward(tx, 'e', 'el', dec);
    expect([next().carryForwardedLeaves, next().totalLeavesAllocated]).toEqual([7, 22]);
  });

  it('an imported opening balance for next year is never added to', async () => {
    const { svc, tx, next, ledger } = setup({ cap: null, used: 5, carried: 0, opening: true });
    await svc.refund(tx, 'e', 'el', 2, dec);
    expect([next().carryForwardedLeaves, next().totalLeavesAllocated]).toEqual([0, 15]);
    expect(ledger.some((l) => l.transactionType === 'CARRY_FORWARD')).toBe(false);
  });
});
