import { LeaveAdminService } from './leave-admin.service';

/** An unused leave type is deleted; one in use is removed only after HR confirms, and its history is kept. */
function setup(counts: { leaveApplications: number; leaveAllocations: number }) {
  const calls: string[] = [];
  const type = { id: 't1', name: 'Optional Holiday', removedAt: null as Date | null, _count: counts };
  const prisma: any = {
    leaveType: {
      findFirst: async ({ where }: any) => (where.removedAt === null && type.removedAt ? null : type),
      delete: async () => { calls.push('delete'); return type; },
      update: async ({ data }: any) => { calls.push('hide'); Object.assign(type, data); return type; },
    },
    leavePolicyDetail: { deleteMany: async () => { calls.push('unlink-policies'); return { count: 1 }; } },
    leaveApplication: { updateMany: async ({ where }: any) => { calls.push(`cancel-${where.status}`); return { count: 2 }; } },
    auditLog: { create: async () => { calls.push('audit'); return {}; } },
    $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
  };
  return { svc: new LeaveAdminService(prisma, {} as any), calls, type };
}

describe('removing a leave type', () => {
  it('an unused type is deleted outright', async () => {
    const { svc, calls } = setup({ leaveApplications: 0, leaveAllocations: 0 });
    await expect(svc.deleteType('c1', 't1', 'u1')).resolves.toMatchObject({ removed: 'deleted' });
    expect(calls).toEqual(['unlink-policies', 'delete']);
  });

  it('a type in use asks for confirmation first', async () => {
    const { svc, calls } = setup({ leaveApplications: 4, leaveAllocations: 12 });
    await expect(svc.deleteType('c1', 't1', 'u1')).rejects.toThrow(/in use \(4 requests, 12 balances\)/);
    expect(calls).toEqual([]);
  });

  it('confirmed: hidden, pending requests cancelled, policies unlinked, audited, never deleted', async () => {
    const { svc, calls, type } = setup({ leaveApplications: 4, leaveAllocations: 12 });
    await expect(svc.deleteType('c1', 't1', 'u1', true)).resolves.toMatchObject({ removed: 'hidden', cancelledRequests: 2 });
    expect(calls).toEqual(['unlink-policies', 'cancel-OPEN', 'hide', 'audit']);
    expect(type.removedAt).toBeInstanceOf(Date);
    await expect(svc.deleteType('c1', 't1', 'u1', true)).rejects.toThrow(/not found/);
  });
});
