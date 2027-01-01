import { IdentityService } from './identity.service';

describe('createUser when the email already has a sign-in account', () => {
  const make = (existing: Record<string, unknown>) => {
    const admin = {
      auth: {
        admin: {
          createUser: jest.fn()
            .mockResolvedValueOnce({ data: null, error: { code: 'email_exists', message: 'already been registered' } })
            .mockResolvedValue({ data: { user: { id: 'auth-2' } }, error: null }),
          deleteUser: jest.fn().mockResolvedValue({ error: null }),
          listUsers: jest.fn().mockResolvedValue({ data: { users: [{ id: 'auth-1', email: 'p@x.com', ...existing }] }, error: null }),
          updateUserById: jest.fn().mockResolvedValue({ error: null }),
          mfa: { listFactors: jest.fn().mockResolvedValue({ data: { factors: [] }, error: null }), deleteFactor: jest.fn() },
          signOut: jest.fn().mockResolvedValue({ error: null }),
        },
      },
    };
    const prisma = { user: { findUnique: jest.fn().mockResolvedValue(null) } };
    const service = new IdentityService({} as never, prisma as never);
    (service as unknown as { admin: unknown }).admin = admin;
    return { service, admin };
  };

  it("links a person's own login without touching its password", async () => {
    const { service, admin } = make({ app_metadata: { provider: 'google' }, email_confirmed_at: '2026-12-01T00:00:00Z', last_sign_in_at: '2026-12-01T00:00:00Z' });
    await expect(service.createUser('p@x.com', 'Temp#12345')).resolves.toEqual({ id: 'auth-1', created: false });
    expect(admin.auth.admin.updateUserById).not.toHaveBeenCalled();
    expect(admin.auth.admin.deleteUser).not.toHaveBeenCalled();
  });

  it('does not reset a confirmed self sign-up that never signed in either', async () => {
    const { service, admin } = make({ app_metadata: { provider: 'email' }, email_confirmed_at: '2026-12-01T00:00:00Z', last_sign_in_at: null });
    await service.createUser('p@x.com', 'Temp#12345');
    expect(admin.auth.admin.updateUserById).not.toHaveBeenCalled();
    expect(admin.auth.admin.deleteUser).not.toHaveBeenCalled();
  });

  it('replaces an account whose email was never confirmed', async () => {
    const { service, admin } = make({ app_metadata: { provider: 'email' }, email_confirmed_at: null, last_sign_in_at: null });
    await expect(service.createUser('p@x.com', 'Temp#12345')).resolves.toEqual({ id: 'auth-2', created: true });
    expect(admin.auth.admin.deleteUser).toHaveBeenCalledWith('auth-1');
  });

  it('resets an orphan it created itself that was never used', async () => {
    const { service, admin } = make({ app_metadata: { jantahr_admin_created: true }, email_confirmed_at: '2026-12-01T00:00:00Z', last_sign_in_at: null });
    await expect(service.createUser('p@x.com', 'Temp#12345')).resolves.toEqual({ id: 'auth-1', created: true });
    expect(admin.auth.admin.updateUserById).toHaveBeenCalledWith('auth-1', { password: 'Temp#12345' });
  });
});
