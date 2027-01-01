import { ServiceUnavailableException } from '@nestjs/common';
import { BillingService } from './billing.service';

/** A company whose Standard renewal failed, on a server with live Razorpay keys. */
function setup(status: string, over: Record<string, unknown> = {}) {
  const env: Record<string, string> = { EDITION: 'cloud', RAZORPAY_KEY_ID: 'rzp_live_x', RAZORPAY_KEY_SECRET: 's', RAZORPAY_PLAN_IDS: JSON.stringify({ STANDARD_MONTHLY: 'plan_live' }) };
  const prev = process.env.EDITION;
  process.env.EDITION = 'cloud';
  const sub = { id: 's1', companyId: 'c1', plan: 'STANDARD', status, seats: 10, provider: 'razorpay', providerSubscriptionId: 'sub_old', currentPeriodEnd: new Date(), ...over };
  const upsert = jest.fn(async () => sub);
  const prisma = {
    subscription: { findUnique: jest.fn(async () => sub), update: jest.fn(async () => sub), upsert },
    employee: { count: jest.fn(async () => 1) },
    company: { findUniqueOrThrow: jest.fn(async () => ({ id: 'c1', name: 'Acme', state: 'Karnataka' })) },
  };
  const service = new BillingService(prisma as never, { get: (k: string) => env[k] } as never, { invalidate: jest.fn() } as never, {} as never);
  return { service, upsert, restore: () => { process.env.EDITION = prev; } };
}
const user = { companyId: 'c1', userId: 'u1', email: 'owner@acme.example' } as never;
const dto = { plan: 'STANDARD', cycle: 'MONTHLY', seats: 10 } as never;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
/** Razorpay answers: the cancel of the old subscription, then the new subscription. */
function razorpay(cancel: () => Response) {
  return jest.fn(async (url: string) => (String(url).endsWith('/cancel') ? cancel() : json({ id: 'sub_new', status: 'created' })));
}

describe('a new plan after a failed renewal', () => {
  const realFetch = global.fetch;
  afterEach(() => { global.fetch = realFetch; });

  for (const status of ['HALTED', 'PAST_DUE']) {
    it(`cancels the unpaid subscription at once before starting the new one (${status})`, async () => {
      const { service, upsert, restore } = setup(status);
      const fetch = razorpay(() => json({ id: 'sub_old', status: 'cancelled' }));
      global.fetch = fetch as never;
      const co = await service.checkout(user, dto);
      expect(co.subscriptionId).toBe('sub_new');
      const calls = fetch.mock.calls as unknown as [string, RequestInit][];
      expect(calls[0][0]).toMatch(/\/subscriptions\/sub_old\/cancel$/);
      expect(JSON.parse(String(calls[0][1].body))).toEqual({ cancel_at_cycle_end: 0 });
      expect(calls[1][0]).toMatch(/\/subscriptions$/);
      expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ update: expect.objectContaining({ providerSubscriptionId: 'sub_new' }) }));
      restore();
    });
  }

  it('goes on when Razorpay says the old subscription has already ended', async () => {
    const { service, restore } = setup('HALTED');
    global.fetch = razorpay(() => json({ error: { description: 'Subscription is not cancellable in cancelled status.' } }, 400)) as never;
    expect((await service.checkout(user, dto)).subscriptionId).toBe('sub_new');
    restore();
  });

  it('starts nothing new when the old subscription could not be stopped', async () => {
    const { service, upsert, restore } = setup('HALTED');
    const fetch = jest.fn(async () => { throw new Error('socket hang up'); });
    global.fetch = fetch as never;
    await expect(service.checkout(user, dto)).rejects.toThrow(ServiceUnavailableException);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(upsert).not.toHaveBeenCalled();
    restore();
  });

  it('does not touch Razorpay before a first purchase from a trial', async () => {
    // a plain trial: no plan bought yet, nothing at Razorpay (a TRIALING row with a paid plan is one waiting for the trial to end)
    const { service, restore } = setup('TRIALING', { plan: 'FREE', providerSubscriptionId: null });
    const fetch = razorpay(() => json({}));
    global.fetch = fetch as never;
    await service.checkout(user, dto);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(String((fetch.mock.calls as unknown as [string][])[0][0])).toMatch(/\/subscriptions$/);
    restore();
  });
});

describe('webhooks for a subscription that a newer checkout replaced', () => {
  function inbox(event: string) {
    const ev = { id: 'evt_1', createdAt: new Date(), payload: { event, payload: { subscription: { entity: { id: 'sub_old', status: 'cancelled', notes: { companyId: 'c1' } } } } } };
    const update = jest.fn(async () => ev);
    const tx = { $queryRaw: jest.fn(async () => [{ locked: true }]), billingEvent: { findMany: jest.fn(async () => [ev]), update } };
    const findUnique = jest.fn(async (q: { where: { providerSubscriptionId?: string; companyId?: string } }) => (q.where.companyId ? { companyId: 'c1', providerSubscriptionId: 'sub_new' } : null));
    const prisma = { $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)), subscription: { findUnique } };
    const service = new BillingService(prisma as never, { get: () => undefined } as never, { invalidate: jest.fn() } as never, {} as never);
    return { service };
  }

  it('its cancellation is applied as nothing to do, without an alert', async () => {
    expect(await inbox('subscription.cancelled').service.processInbox()).toEqual({ processed: 1, failed: 0 });
  });

  it('a charge on it still fails loudly, so a double charge is never missed', async () => {
    expect(await inbox('subscription.charged').service.processInbox()).toEqual({ processed: 0, failed: 1 });
  });
});
