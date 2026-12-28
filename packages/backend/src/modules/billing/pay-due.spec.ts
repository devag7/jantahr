import { BillingService } from './billing.service';

const DAY = 86_400_000;
const user = { companyId: 'c1', userId: 'u1', email: 'owner@acme.example' } as never;

/** A company whose monthly Standard renewal (12 seats) failed yesterday. */
function setup(provider: 'razorpay' | 'mock', o: Record<string, unknown> = {}) {
  const env: Record<string, string> = provider === 'razorpay'
    ? { RAZORPAY_KEY_ID: 'rzp_live_x', RAZORPAY_KEY_SECRET: 's', RAZORPAY_PLAN_IDS: '{}', BILLING_SELLER_GSTIN: '29ABCDE1234F1Z5' }
    : { BILLING_PROVIDER: 'mock', BILLING_SELLER_GSTIN: '29ABCDE1234F1Z5' };
  const prev = process.env.EDITION;
  process.env.EDITION = 'cloud';
  const periodEnd = new Date(Date.now() - DAY);
  const sub: Record<string, unknown> = { id: 's1', companyId: 'c1', plan: 'STANDARD', status: 'PAST_DUE', cycle: 'MONTHLY', seats: 12, pendingSeats: null, provider: provider === 'razorpay' ? 'razorpay' : 'mock', providerSubscriptionId: 'sub_1', currentPeriodEnd: periodEnd, ...o };
  const update = jest.fn(async ({ data }: { data: Record<string, unknown> }) => Object.assign(sub, data));
  const created: unknown[] = [];
  const tx = { $executeRaw: jest.fn(), billingInvoice: { count: jest.fn(async () => 0), create: jest.fn(async ({ data }: { data: unknown }) => created.push(data)) } };
  const prisma = {
    subscription: { findUnique: jest.fn(async () => sub), update },
    company: { findUniqueOrThrow: jest.fn(async () => ({ id: 'c1', name: 'Acme', legalName: 'Acme Pvt Ltd', state: 'Karnataka', gstin: null })) },
    billingInvoice: { findUnique: jest.fn(async () => null) },
    $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const service = new BillingService(prisma as never, { get: (k: string) => env[k] } as never, { invalidate: jest.fn() } as never, { notifyRoles: jest.fn() } as never);
  return { service, sub, created, periodEnd, restore: () => { process.env.EDITION = prev; } };
}

describe('Pay now after a failed renewal', () => {
  const realFetch = global.fetch;
  afterEach(() => { global.fetch = realFetch; });

  it('hands the browser the same subscription and the overdue amount, and charges nothing itself', async () => {
    const { service, sub, restore } = setup('razorpay');
    global.fetch = jest.fn() as never;
    const r = await service.payDue(user);
    expect(r).toMatchObject({ provider: 'razorpay', subscriptionId: 'sub_1', razorpayKeyId: 'rzp_live_x' });
    expect(r.amount).toMatchObject({ taxablePaise: 5900 * 12, totalPaise: Math.round(5900 * 12 * 1.18) });
    expect(global.fetch).not.toHaveBeenCalled();
    expect(sub.status).toBe('PAST_DUE'); // only Razorpay's charge webhook makes it active again
    restore();
  });

  it('uses the seat count the renewal was for when seats were cut at renewal', async () => {
    const { service, restore } = setup('razorpay', { pendingSeats: 10 });
    expect((await service.payDue(user)).amount.taxablePaise).toBe(5900 * 10);
    restore();
  });

  it('is refused when nothing is overdue, or for a plan bought on another Razorpay account', async () => {
    for (const o of [{ status: 'ACTIVE' }, { status: 'HALTED' }, { plan: 'FREE' }, { providerSubscriptionId: null }]) {
      const { service, restore } = setup('razorpay', o);
      await expect(service.payDue(user)).rejects.toThrow(/no overdue payment/);
      restore();
    }
    const { service, restore } = setup('razorpay', { provider: 'razorpay_test' });
    await expect(service.payDue(user)).rejects.toThrow(/different Razorpay account or mode/);
    restore();
  });

  it('with the mock provider, settles the renewal from the end of the unpaid period, with an invoice', async () => {
    const { service, sub, created, periodEnd, restore } = setup('mock');
    await service.payDue(user);
    expect(sub).toMatchObject({ status: 'ACTIVE', currentPeriodStart: periodEnd });
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({ seats: 12, totalPaise: Math.round(5900 * 12 * 1.18), periodStart: periodEnd });
    restore();
  });
});
