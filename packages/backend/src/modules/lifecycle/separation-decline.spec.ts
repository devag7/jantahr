import { SeparationService } from './separation.service';

/** A declined resignation is kept (status REJECTED, with the comment), audited, and reused when the employee resigns again. */
function setup() {
  const rows: any[] = [];
  const audit: any[] = [];
  const prisma: any = {
    employee: { findUniqueOrThrow: async () => ({ id: 'e1', firstName: 'Vikram', lastName: 'Singh', noticeperiodDays: 30 }) },
    employeeSeparation: {
      findUnique: async ({ where }: any) => rows.find((r) => r.employeeId === where.employeeId) ?? null,
      findFirst: async ({ where }: any) => rows.find((r) => r.id === where.id) ?? null,
      create: async ({ data }: any) => { const r = { id: `s${rows.length + 1}`, ...data, clearances: [] }; rows.push(r); return r; },
      update: async ({ where, data }: any) => Object.assign(rows.find((r) => r.id === where.id), data),
      delete: async () => { throw new Error('a declined resignation must not be deleted'); },
    },
    auditLog: { create: async ({ data }: any) => audit.push(data) },
    $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
  };
  const access = { requireEmployee: () => 'e1', assertEmployeeAccess: async () => undefined, assertCanApproveFor: async () => undefined };
  const notifications = { notifyApproverOf: async () => undefined, notifyEmployee: async () => undefined };
  const svc = new SeparationService(prisma, access as any, notifications as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
  return { svc, rows, audit };
}

const employee = { userId: 'u1', companyId: 'c1', employeeId: 'e1', role: 'EMPLOYEE' } as any;
const manager = { userId: 'u2', companyId: 'c1', employeeId: 'e2', role: 'MANAGER' } as any;

describe('declining a resignation', () => {
  it('keeps the record as REJECTED with the comment, and writes an audit entry', async () => {
    const { svc, rows, audit } = setup();
    const sep = await svc.resign(employee, { reason: 'Moving cities' } as any);
    await svc.decide(manager, sep.id, false, { comment: 'Please stay till March' } as any);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: 'REJECTED', decisionComment: 'Please stay till March' });
    expect(audit[0]).toMatchObject({ entityType: 'separation', action: 'DECLINE', entityId: sep.id });
  });

  it('the employee can resign again, reusing the same record', async () => {
    const { svc, rows } = setup();
    const first = await svc.resign(employee, { reason: 'Moving cities' } as any);
    await svc.decide(manager, first.id, false, {} as any);
    const again = await svc.resign(employee, { reason: 'Moving cities, final' } as any);
    expect(again.id).toBe(first.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: 'PENDING', decisionComment: null, exitInterviewNotes: 'Moving cities, final' });
  });

  it('a pending resignation still blocks a second one', async () => {
    const { svc } = setup();
    await svc.resign(employee, { reason: 'x' } as any);
    await expect(svc.resign(employee, { reason: 'y' } as any)).rejects.toThrow(/already in progress/);
  });
});
