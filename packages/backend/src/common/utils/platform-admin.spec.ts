import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { BillingService } from '../../modules/billing/billing.service';
import { EmployeesService } from '../../modules/core-hr/employees/employees.service';
import { PrivacyController } from '../../modules/privacy/privacy.controller';
import { isPlatformAdmin } from './platform-admin';

const OPS = 'ops@jantahr.com, second@jantahr.com';
const user = (email: string) => ({ userId: 'u1', email, role: 'SUPER_ADMIN', companyId: 'c1', employeeId: null }) as any;
const session = (email: string) => ({ authId: 'a1', email, aal: 'aal2', methods: [], sessionId: null, issuedAt: 0, metadata: {} }) as any;

describe('isPlatformAdmin', () => {
  it('needs the verified token email on the list and the account email to match it', () => {
    expect(isPlatformAdmin(OPS, user('ops@jantahr.com'), session('ops@jantahr.com'))).toBe(true);
    expect(isPlatformAdmin(OPS, user('OPS@jantahr.com'), session('ops@jantahr.com'))).toBe(true);
    // HR renamed an account to the operator's address, but the person signed in as someone else
    expect(isPlatformAdmin(OPS, user('ops@jantahr.com'), session('hr@tenant.com'))).toBe(false);
    // token is an operator's, the JantaHR account is not
    expect(isPlatformAdmin(OPS, user('hr@tenant.com'), session('ops@jantahr.com'))).toBe(false);
    expect(isPlatformAdmin(OPS, user('ops@jantahr.com'), undefined)).toBe(false);
    expect(isPlatformAdmin('', user('ops@jantahr.com'), session('ops@jantahr.com'))).toBe(false);
  });
});

describe('operator endpoints', () => {
  const config = { get: (k: string) => (k === 'PLATFORM_ADMIN_EMAILS' ? OPS : undefined) } as any;

  it('GET /billing/platform/tenants checks the verified sign-in email', async () => {
    const prisma: any = { company: { findMany: async () => [] }, subscription: { findMany: async () => [] }, employee: { groupBy: async () => [] } };
    const billing = new BillingService(prisma, config, { invalidate: jest.fn() } as any, {} as any);
    await expect(billing.tenants(user('ops@jantahr.com'), session('hr@tenant.com'))).rejects.toBeInstanceOf(ForbiddenException);
    await expect(billing.tenants(user('hr@tenant.com'), session('ops@jantahr.com'))).rejects.toBeInstanceOf(ForbiddenException);
    await expect(billing.tenants(user('ops@jantahr.com'), session('ops@jantahr.com'))).resolves.toMatchObject({ totals: { tenants: 0 } });
  });

  it('POST /privacy/housekeeping/run checks the verified sign-in email', async () => {
    const sweep = jest.fn(async () => ({ ok: true }));
    const ctrl = new PrivacyController({} as any, {} as any, {} as any, {} as any, {} as any, { sweep } as any, {} as any, config);
    expect(() => ctrl.runHousekeeping(user('ops@jantahr.com'), session('hr@tenant.com'))).toThrow(ForbiddenException);
    expect(() => ctrl.runHousekeeping(user('hr@tenant.com'), session('ops@jantahr.com'))).toThrow(ForbiddenException);
    expect(sweep).not.toHaveBeenCalled();
    await ctrl.runHousekeeping(user('ops@jantahr.com'), session('ops@jantahr.com'));
    expect(sweep).toHaveBeenCalledTimes(1);
  });
});

describe('HR cannot give an employee an operator address', () => {
  const before = process.env.PLATFORM_ADMIN_EMAILS;
  beforeAll(() => { process.env.PLATFORM_ADMIN_EMAILS = OPS; });
  afterAll(() => { process.env.PLATFORM_ADMIN_EMAILS = before; });

  function setup() {
    const identity = { setEmail: jest.fn(), createUser: jest.fn() };
    const prisma: any = {
      employee: { findFirst: async () => ({ id: 'e1', userId: 'u9', email: 'staff@tenant.com', employeeCode: 'E1' }) },
      user: { findUnique: async () => null },
    };
    const access = { assertCanManageAccount: async () => undefined };
    const entitlements = { assertSeats: async () => undefined };
    const svc = new EmployeesService(prisma, access as any, {} as any, {} as any, {} as any, {} as any, {} as any, entitlements as any, identity as any, {} as any);
    return { svc, identity };
  }
  const hr = { userId: 'uHr', email: 'hr@tenant.com', role: 'SUPER_ADMIN', companyId: 'c1', employeeId: 'eHr' } as any;

  it('on update: refused before the sign-in email is touched', async () => {
    const { svc, identity } = setup();
    await expect(svc.update(hr, 'e1', { email: 'Second@JantaHR.com' } as any)).rejects.toBeInstanceOf(BadRequestException);
    expect(identity.setEmail).not.toHaveBeenCalled();
  });

  it('on create: refused before a sign-in account is made', async () => {
    const { svc, identity } = setup();
    await expect(svc.create(hr, { email: 'ops@jantahr.com', firstName: 'A', lastName: 'B' } as any)).rejects.toBeInstanceOf(BadRequestException);
    expect(identity.createUser).not.toHaveBeenCalled();
  });
});
