import { CompanyService } from './company.service';

/** Switching Jan-Dec to Apr-Mar stretches the running year instead of cutting it: nothing lapses on 31 Dec. */
const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
function setup(opts: { early?: { used: number } } = {}) {
  const company = { id: 'c1', leaveYearStartMonth: 1 };
  const allocs: any[] = [
    { id: 'a1', companyId: 'c1', employeeId: 'e1', leaveTypeId: 'cl', fromDate: d('2026-01-01'), toDate: d('2026-12-31'), usedLeaves: 3 },
    { id: 'a2', companyId: 'c1', employeeId: 'e2', leaveTypeId: 'cl', fromDate: d('2026-01-01'), toDate: d('2026-12-31'), usedLeaves: 0 },
  ];
  if (opts.early) allocs.push({ id: 'n1', companyId: 'c1', employeeId: 'e1', leaveTypeId: 'cl', fromDate: d('2027-01-01'), toDate: d('2027-12-31'), usedLeaves: opts.early.used });
  const audit: any[] = [];
  const ledgerDeletes: any[] = [];
  const match = (a: any, w: any) => a.companyId === w.companyId
    && (!w.fromDate || ((w.fromDate.lte === undefined || a.fromDate <= w.fromDate.lte) && (w.fromDate.gt === undefined || a.fromDate > w.fromDate.gt)))
    && (!w.toDate || a.toDate >= w.toDate.gte);
  const prisma: any = {
    company: { findUnique: async () => company, update: async ({ data }: any) => Object.assign(company, data) },
    leaveAllocation: {
      findMany: async ({ where }: any) => allocs.filter((a) => match(a, where)),
      updateMany: async ({ where, data }: any) => { const r = allocs.filter((a) => match(a, where)); r.forEach((a) => Object.assign(a, data)); return { count: r.length }; },
      delete: async ({ where }: any) => allocs.splice(allocs.findIndex((a) => a.id === where.id), 1),
    },
    leaveLedgerEntry: { deleteMany: async (q: any) => { ledgerDeletes.push(q); return { count: 1 }; } },
    auditLog: { create: async ({ data }: any) => audit.push(data) },
  };
  prisma.$transaction = async (cb: any) => cb(prisma);
  return { svc: new CompanyService(prisma, {} as any, {} as any), allocs, company, audit, ledgerDeletes };
}
const today = d('2026-12-04');

describe('switching the leave year', () => {
  it('previews the stretch: 2026 balances run to 31 Mar 2027, the first Apr-Mar year starts 1 Apr 2027', async () => {
    const { svc } = setup();
    const p: any = await svc.leaveYearPreview('c1', 4, today);
    expect(p).toMatchObject({ changes: true, stretchTo: '2027-03-31', firstNewYear: '2027-04-01', allocations: 2, employees: 2, blocked: null });
  });

  it('switch: running allocations stretched, setting saved, audited', async () => {
    const { svc, allocs, company, audit } = setup();
    await svc.setLeaveYear('c1', 'u1', 4, today);
    expect(allocs.map((a) => a.toDate)).toEqual([d('2027-03-31'), d('2027-03-31')]);
    expect(company.leaveYearStartMonth).toBe(4);
    expect(audit[0]).toMatchObject({ entityType: 'company', action: 'LEAVE_YEAR' });
  });

  it('an empty allocation made early for January 2027 is folded in', async () => {
    const { svc, allocs, ledgerDeletes } = setup({ early: { used: 0 } });
    await svc.setLeaveYear('c1', 'u1', 4, today);
    expect(allocs.map((a) => a.id)).toEqual(['a1', 'a2']);
    expect(ledgerDeletes).toHaveLength(1);
  });

  it('refused when leave was already taken from such an early allocation', async () => {
    const { svc, company } = setup({ early: { used: 2 } });
    await expect(svc.setLeaveYear('c1', 'u1', 4, today)).rejects.toThrow(/Cancel that leave/);
    expect(company.leaveYearStartMonth).toBe(1);
  });

  it('the same setting again changes nothing', async () => {
    const { svc, allocs } = setup();
    await expect(svc.setLeaveYear('c1', 'u1', 1, today)).resolves.toMatchObject({ changes: false });
    expect(allocs[0].toDate).toEqual(d('2026-12-31'));
  });

  it('only January or April', async () => {
    const { svc } = setup();
    await expect(svc.leaveYearPreview('c1', 7, today)).rejects.toThrow(/January or April/);
  });
});
