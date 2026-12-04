import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AccessService } from '../../common/access/access.service';
import { ErasureService } from './erasure.service';

/** Erasing someone's record follows the same account rule as status and password changes. */
const ROLES: Record<string, string> = { uSuper: 'SUPER_ADMIN', uHr: 'HR_ADMIN', uHr2: 'HR_ADMIN', uEmp: 'EMPLOYEE' };
const EMP_OF: Record<string, string> = { eSuper: 'uSuper', eHr2: 'uHr2', eEmp: 'uEmp' };

function setup() {
  const prisma: any = {
    user: { findUnique: async ({ where }: any) => (ROLES[where.id] ? { role: ROLES[where.id], authId: null } : null) },
    employee: { findFirst: async ({ where }: any) => (EMP_OF[where.id] ? { id: where.id, userId: EMP_OF[where.id], employeeCode: 'E1', documents: [] } : null) },
  };
  return new ErasureService(prisma, {} as any, { get: () => undefined } as any, {} as any, {} as any, new AccessService(prisma));
}
const actor = (userId: string, role: string) => ({ userId, role, companyId: 'c1', employeeId: null }) as any;
// a wrong confirmation code stops erase right after the permission checks, so nothing else needs mocking
const dto = { confirmEmployeeCode: 'WRONG' } as any;

describe('erasing an employee record', () => {
  it('an HR Admin cannot erase a Super Admin or another HR Admin', async () => {
    await expect(setup().erase(actor('uHr', 'HR_ADMIN'), 'eSuper', dto)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(setup().erase(actor('uHr', 'HR_ADMIN'), 'eHr2', dto)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('an HR Admin gets past the account check for an ordinary employee', async () => {
    await expect(setup().erase(actor('uHr', 'HR_ADMIN'), 'eEmp', dto)).rejects.toThrow(BadRequestException);
    await expect(setup().erase(actor('uHr', 'HR_ADMIN'), 'eEmp', dto)).rejects.toThrow(/does not match/);
  });

  it('a Super Admin gets past the account check for an HR Admin', async () => {
    await expect(setup().erase(actor('uSuper', 'SUPER_ADMIN'), 'eHr2', dto)).rejects.toThrow(/does not match/);
  });
});
