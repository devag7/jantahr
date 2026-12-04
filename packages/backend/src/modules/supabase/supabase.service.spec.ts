import { HARDEN_LOCK_TIMEOUT, hardenOnBoot, SupabaseService } from './supabase.service';

describe('hardenOnBoot', () => {
  it('is off on Vercel, where every cold start would lock every table', () => {
    expect(hardenOnBoot({ VERCEL: '1' })).toBe(false);
  });
  it('is on for long-running servers', () => {
    expect(hardenOnBoot({})).toBe(true);
  });
  it('follows SUPABASE_HARDEN_ON_BOOT when it is set', () => {
    expect(hardenOnBoot({ VERCEL: '1', SUPABASE_HARDEN_ON_BOOT: 'true' })).toBe(true);
    expect(hardenOnBoot({ SUPABASE_HARDEN_ON_BOOT: 'false' })).toBe(false);
  });
});

describe('SupabaseService.onModuleInit', () => {
  const env = { ...process.env };
  afterEach(() => { process.env = { ...env }; });

  function service() {
    const calls: string[] = [];
    const prisma = {
      $executeRawUnsafe: jest.fn((sql: string) => { calls.push(sql); return sql; }),
      $transaction: jest.fn(async (steps: unknown[]) => steps),
    };
    const svc = Object.create(SupabaseService.prototype) as SupabaseService;
    Object.assign(svc, { prisma, logger: { warn: jest.fn() } });
    return { svc, prisma, calls };
  }

  it('runs the hardening in one transaction with a lock timeout first', async () => {
    delete process.env.VERCEL; delete process.env.SUPABASE_HARDEN_ON_BOOT;
    const { svc, prisma, calls } = service();
    await svc.onModuleInit();
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(calls).toEqual([`SET LOCAL lock_timeout = '${HARDEN_LOCK_TIMEOUT}'`, 'SELECT public.jantahr_supabase_harden()']);
  });

  it('does nothing on Vercel', async () => {
    process.env.VERCEL = '1'; delete process.env.SUPABASE_HARDEN_ON_BOOT;
    const { svc, prisma } = service();
    await svc.onModuleInit();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('logs and carries on when the lock is not granted in time', async () => {
    delete process.env.VERCEL; delete process.env.SUPABASE_HARDEN_ON_BOOT;
    const { svc, prisma } = service();
    prisma.$transaction.mockRejectedValue(new Error('canceling statement due to lock timeout'));
    await expect(svc.onModuleInit()).resolves.toBeUndefined();
  });
});
