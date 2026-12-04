import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { todayIST } from '../../common/utils/dates';
import { LeaveApplicationService } from './leave-application.service';
import { LeaveController } from './leave.controller';

const enc = (employeeId: string) => ({ id: 'n1', employeeId, leaveTypeId: 'lt1', encashableDays: 2, encashmentAmount: 4000, status: 'PENDING' });

function service(rows: any[]) {
  const written: string[] = [];
  const prisma: any = {
    leaveEncashment: {
      findFirst: async ({ where }: any) => rows.find((r) => r.id === where.id) ?? null,
      findMany: async () => rows,
      update: async ({ data }: any) => { written.push(`update:${data.status}`); return data; },
    },
    salaryComponent: { findFirst: async () => null },
  };
  const access = { scopeEmployeeIds: async () => null };
  return { svc: new LeaveApplicationService(prisma, access as any, {} as any, {} as any, {} as any, {} as any, {} as any), written };
}
const hr = { userId: 'uHr', role: 'HR_ADMIN', companyId: 'c1', employeeId: 'eHr' } as any;

describe('deciding a leave encashment', () => {
  it('an admin cannot approve or reject their own encashment', async () => {
    const { svc, written } = service([enc('eHr')]);
    await expect(svc.decideEncashment(hr, 'n1', true)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(svc.decideEncashment(hr, 'n1', false)).rejects.toBeInstanceOf(ForbiddenException);
    expect(written).toEqual([]);
  });

  it('an admin can decide someone else\'s', async () => {
    const { svc, written } = service([enc('eOther')]);
    await svc.decideEncashment(hr, 'n1', false);
    expect(written).toEqual(['update:REJECTED']);
  });
});

describe('listing encashments', () => {
  const rows = [enc('eTeam'), { ...enc('eMgr'), id: 'n2' }];
  it('a manager sees the amount only on their own request', async () => {
    const list = await service(rows).svc.listEncashments({ userId: 'uMgr', role: 'MANAGER', companyId: 'c1', employeeId: 'eMgr' } as any);
    expect(list.find((r) => r.id === 'n1')!.encashmentAmount).toBeNull();
    expect(list.find((r) => r.id === 'n2')!.encashmentAmount).toBe(4000);
  });
  it('payroll roles see every amount', async () => {
    const list = await service(rows).svc.listEncashments({ userId: 'uP', role: 'PAYROLL_ADMIN', companyId: 'c1', employeeId: 'eP' } as any);
    expect(list.map((r) => r.encashmentAmount)).toEqual([4000, 4000]);
  });
});

describe('leave year rollover', () => {
  const now = todayIST().getUTCFullYear();
  const calls: number[] = [];
  const ctrl = new LeaveController({} as any, {} as any, {} as any, { rolloverYear: async (y: number) => { calls.push(y); return { ok: true }; } } as any, {} as any);
  const u = { companyId: 'c1' } as any;

  it('runs for last, this and next year', async () => {
    for (const y of [now - 1, now, now + 1]) await ctrl.rollover(u, y);
    expect(calls).toEqual([now - 1, now, now + 1]);
  });

  it('refuses any other year, or a value that is not a whole number', () => {
    for (const y of [now - 2, now + 2, 0, 99999, NaN, now + 0.5]) expect(() => ctrl.rollover(u, y)).toThrow(BadRequestException);
  });
});
