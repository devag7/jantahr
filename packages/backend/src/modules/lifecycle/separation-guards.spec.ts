import { ForbiddenException } from '@nestjs/common';
import { AccessService } from '../../common/access/access.service';
import { SeparationService } from './separation.service';

/** Separating or completing someone's exit follows the same account rule as status and password changes. */
const ROLES: Record<string, string> = { uSuper: 'SUPER_ADMIN', uHr: 'HR_ADMIN', uHr2: 'HR_ADMIN', uEmp: 'EMPLOYEE' };
const EMP_OF: Record<string, string> = { eSuper: 'uSuper', eHr2: 'uHr2', eEmp: 'uEmp' };

function setup(sepFor = 'eEmp') {
  const writes: string[] = [];
  const employee = (id: string) => ({ id, userId: EMP_OF[id], status: 'ACTIVE', dateOfJoining: new Date('2020-01-01'), noticeperiodDays: 30 });
  const prisma: any = {
    user: {
      findUnique: async ({ where }: any) => (ROLES[where.id] ? { role: ROLES[where.id] } : null),
      update: async () => { writes.push('user.update'); return { authId: null }; },
    },
    employee: {
      findFirst: async ({ where }: any) => (EMP_OF[where.id] ? employee(where.id) : null),
      findUniqueOrThrow: async ({ where }: any) => employee(where.id),
      update: async () => { writes.push('employee.update'); return {}; },
    },
    employeeSeparation: {
      findUnique: async () => null,
      findFirst: async () => ({ id: 's1', employeeId: sepFor, lastWorkingDate: new Date('2026-12-31'), clearances: [], fnfSettlement: { status: 'APPROVED' } }),
      create: async ({ data }: any) => { writes.push('separation.create'); return { id: 's1', ...data, lastWorkingDate: data.lastWorkingDate }; },
    },
    $transaction: async (ops: Promise<unknown>[]) => { writes.push('$transaction'); return Promise.all(ops); },
  };
  const access = new AccessService(prisma);
  const identity = { setBanned: async () => undefined, revokeSessions: async () => undefined };
  const svc = new SeparationService(prisma, access, {} as any, {} as any, {} as any, {} as any, identity as any, { forget: () => undefined } as any, {} as any);
  return { svc, writes };
}

const actor = (userId: string, role: string) => ({ userId, role, companyId: 'c1', employeeId: `e-${userId}` }) as any;
const dto = (employeeId: string) => ({ employeeId, separationType: 'TERMINATION', lastWorkingDate: '2026-12-31' }) as any;

describe('initiating a separation', () => {
  it('an HR Admin cannot separate a Super Admin or another HR Admin', async () => {
    for (const target of ['eSuper', 'eHr2']) {
      const { svc, writes } = setup();
      await expect(svc.initiate(actor('uHr', 'HR_ADMIN'), dto(target))).rejects.toBeInstanceOf(ForbiddenException);
      expect(writes).toEqual([]);
    }
  });

  it('an HR Admin can separate an ordinary employee', async () => {
    const { svc, writes } = setup();
    await svc.initiate(actor('uHr', 'HR_ADMIN'), dto('eEmp'));
    expect(writes).toContain('separation.create');
  });

  it('a Super Admin can separate an HR Admin', async () => {
    const { svc, writes } = setup();
    await svc.initiate(actor('uSuper', 'SUPER_ADMIN'), dto('eHr2'));
    expect(writes).toContain('separation.create');
  });
});

describe('completing a separation', () => {
  it('an HR Admin cannot complete the exit of a Super Admin (no deactivation is written)', async () => {
    const { svc, writes } = setup('eSuper');
    await expect(svc.complete(actor('uHr', 'HR_ADMIN'), 's1')).rejects.toBeInstanceOf(ForbiddenException);
    expect(writes).toEqual([]);
  });

  it('an HR Admin can complete an ordinary employee\'s exit', async () => {
    const { svc, writes } = setup('eEmp');
    await svc.complete(actor('uHr', 'HR_ADMIN'), 's1');
    expect(writes).toContain('$transaction');
  });
});

describe('F&F figures in separation views', () => {
  const fnf = { status: 'PENDING', lastSalary: 50000, gratuityAmount: 120000, netPayable: 170000 };
  function viewSetup() {
    const rows = [{ id: 's1', employeeId: 'eTeam', fnfSettlement: fnf }, { id: 's2', employeeId: 'eMgr', fnfSettlement: fnf }];
    const prisma: any = {
      employeeSeparation: { findMany: async () => rows, findFirst: async ({ where }: any) => rows.find((r) => r.id === where.id) ?? null },
    };
    const access = { scopeEmployeeIds: async () => null, assertEmployeeAccess: async () => undefined };
    return new SeparationService(prisma, access as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
  }
  const manager = { userId: 'uMgr', role: 'MANAGER', companyId: 'c1', employeeId: 'eMgr' } as any;

  it('a manager sees their team\'s separations without the settlement, but their own with it', async () => {
    const list = await viewSetup().list(manager);
    expect(list.find((s) => s.id === 's1')!.fnfSettlement).toBeNull();
    expect(list.find((s) => s.id === 's2')!.fnfSettlement).toEqual(fnf);
    expect((await viewSetup().getOne(manager, 's1')).fnfSettlement).toBeNull();
  });

  it('payroll roles see the settlement', async () => {
    const payroll = { userId: 'uP', role: 'PAYROLL_ADMIN', companyId: 'c1', employeeId: 'eP' } as any;
    expect((await viewSetup().getOne(payroll, 's1')).fnfSettlement).toEqual(fnf);
    expect((await viewSetup().list(payroll)).map((s) => s.fnfSettlement)).toEqual([fnf, fnf]);
  });
});
