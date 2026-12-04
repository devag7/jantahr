import { ForbiddenException } from '@nestjs/common';
import { AuthService } from './auth.service';

describe('setPassword without the current password', () => {
  const make = () => {
    const identity = { setPassword: jest.fn(), revokeSessions: jest.fn() };
    const prisma = { user: { update: jest.fn() } };
    const accounts = { forget: jest.fn() };
    const service = new AuthService(prisma as never, {} as never, identity as never, accounts as never, {} as never);
    return { service, identity };
  };
  const user = { userId: 'u1' } as never;
  const base = { authId: 'a1', email: 'x@y.z', aal: 'aal1' as const, sessionId: 's1', metadata: {} };
  const now = Date.now();

  it('works within 15 minutes of using the email link', async () => {
    const { service, identity } = make();
    await service.setPassword(user, { ...base, methods: ['recovery'], issuedAt: now, methodTimes: { recovery: now - 5 * 60_000 } }, 'NewPass#2026');
    expect(identity.setPassword).toHaveBeenCalled();
  });

  it('is refused when a refreshed token is new but the email link was used long ago', async () => {
    const { service, identity } = make();
    await expect(service.setPassword(user, { ...base, methods: ['magiclink'], issuedAt: now, methodTimes: { magiclink: now - 2 * 3600_000 } }, 'NewPass#2026')).rejects.toBeInstanceOf(ForbiddenException);
    expect(identity.setPassword).not.toHaveBeenCalled();
  });

  it('is refused for a password sign-in', async () => {
    const { service } = make();
    await expect(service.setPassword(user, { ...base, methods: ['password'], issuedAt: now, methodTimes: { password: now } }, 'NewPass#2026')).rejects.toBeInstanceOf(ForbiddenException);
  });
});
