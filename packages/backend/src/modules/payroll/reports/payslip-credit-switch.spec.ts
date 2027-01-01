import { BadRequestException } from '@nestjs/common';
import { CompanyService, PAYSLIP_CREDIT_PAID_ONLY } from '../../core-hr/company/company.service';
import { canHidePayslipCredit, showPayslipCredit } from './payslip-credit';

const cloud = (plan: string, status: string) => ({ edition: 'cloud', plan, status }) as never;
const selfHosted = { edition: 'self_hosted', plan: 'SELF_HOSTED', status: 'SELF_HOSTED' } as never;

describe('payslip line switch', () => {
  it('only a paid plan that is not a trial may hide the line', () => {
    expect(canHidePayslipCredit(cloud('STANDARD', 'ACTIVE'))).toBe(true);
    expect(canHidePayslipCredit(cloud('PROFESSIONAL', 'PAST_DUE'))).toBe(true);
    expect(canHidePayslipCredit(cloud('FREE', 'ACTIVE'))).toBe(false);
    expect(canHidePayslipCredit(cloud('PROFESSIONAL', 'TRIALING'))).toBe(false);
    expect(canHidePayslipCredit(selfHosted)).toBe(false);
  });

  it('shows the line unless a paying company switched it off', () => {
    expect(showPayslipCredit(cloud('STANDARD', 'ACTIVE'), false)).toBe(true);
    expect(showPayslipCredit(cloud('STANDARD', 'ACTIVE'), true)).toBe(false);
    // a choice made on a paid plan is ignored after a downgrade or during a trial
    expect(showPayslipCredit(cloud('FREE', 'EXPIRED'), true)).toBe(true);
    expect(showPayslipCredit(cloud('PROFESSIONAL', 'TRIALING'), true)).toBe(true);
    expect(showPayslipCredit(selfHosted, false)).toBe(false);
  });

  const service = (stored: boolean, plan: string, status: string) => {
    const update = jest.fn(async ({ data }) => ({ id: 'c1', ...data }));
    const prisma = { company: { findUnique: jest.fn(async () => ({ id: 'c1', hidePayslipCredit: stored })), update } };
    const entitlements = { for: jest.fn(async () => cloud(plan, status)) };
    return { svc: new CompanyService(prisma as never, {} as never, entitlements as never), update };
  };

  it('refuses switching the line off on Free or a trial', async () => {
    for (const [plan, status] of [['FREE', 'ACTIVE'], ['PROFESSIONAL', 'TRIALING']]) {
      const { svc, update } = service(false, plan, status);
      await expect(svc.update('c1', { hidePayslipCredit: true })).rejects.toThrow(new BadRequestException(PAYSLIP_CREDIT_PAID_ONLY));
      expect(update).not.toHaveBeenCalled();
    }
  });

  it('lets a paid plan switch it off, and anyone switch it back on or keep an earlier choice', async () => {
    let s = service(false, 'STANDARD', 'ACTIVE');
    await s.svc.update('c1', { hidePayslipCredit: true });
    expect(s.update).toHaveBeenCalledWith({ where: { id: 'c1' }, data: { hidePayslipCredit: true } });
    s = service(true, 'FREE', 'EXPIRED');
    await s.svc.update('c1', { hidePayslipCredit: true, city: 'Pune' });
    expect(s.update).toHaveBeenCalled();
    s = service(true, 'FREE', 'ACTIVE');
    await s.svc.update('c1', { hidePayslipCredit: false });
    expect(s.update).toHaveBeenCalledWith({ where: { id: 'c1' }, data: { hidePayslipCredit: false } });
  });
});
