import { ForbiddenException } from '@nestjs/common';
import { SalarySetupService } from './salary-setup.service';

/** Payroll staff cannot assign their own salary, add their own extras or loans, or write off their own loan. */
function setup() {
  const prisma: any = {
    employee: { findFirst: async () => ({ id: 'eOther', dateOfJoining: new Date('2020-01-01') }) },
    salaryStructure: { findFirst: async () => null },
    salaryComponent: { findFirst: async () => null },
    additionalSalary: { findFirst: async () => ({ id: 'a1', employeeId: 'eSelf', payrollDate: new Date() }) },
    employeeLoan: { findFirst: async () => ({ id: 'l1', employeeId: 'eSelf' }) },
  };
  return new SalarySetupService(prisma, {} as any);
}
const payroll = { userId: 'uP', role: 'PAYROLL_ADMIN', companyId: 'c1', employeeId: 'eSelf' } as any;

describe('payroll changes to your own pay', () => {
  it('are refused for assignments, additional salary and loans', async () => {
    const svc = setup();
    await expect(svc.assign(payroll, { employeeId: 'eSelf', salaryStructureId: 's1', fromDate: '2026-04-01', base: 1 } as any)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(svc.createAdditional(payroll, { employeeId: 'eSelf', salaryComponentId: 'c1', amount: 1, payrollDate: '2026-04-01' } as any)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(svc.createLoan(payroll, { employeeId: 'eSelf', principal: 1000, totalInstallments: 10, startDate: '2026-04-01' } as any)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(svc.deleteAdditional(payroll, 'a1')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(svc.closeLoan(payroll, 'l1')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('are allowed for someone else (they fail later on the missing structure, not on the self check)', async () => {
    const svc = setup();
    await expect(svc.assign(payroll, { employeeId: 'eOther', salaryStructureId: 's1', fromDate: '2026-04-01', base: 1 } as any)).rejects.toThrow(/Salary structure not found/);
    await expect(svc.createAdditional(payroll, { employeeId: 'eOther', salaryComponentId: 'c1', amount: 1, payrollDate: '2026-04-01' } as any)).rejects.toThrow(/non-statutory/);
  });

  it('are allowed for the Super Admin, the company owner (often the only admin)', async () => {
    const svc = setup();
    const owner = { ...payroll, role: 'SUPER_ADMIN' };
    await expect(svc.assign(owner, { employeeId: 'eSelf', salaryStructureId: 's1', fromDate: '2026-04-01', base: 1 } as any)).rejects.toThrow(/Salary structure not found/);
  });
});
