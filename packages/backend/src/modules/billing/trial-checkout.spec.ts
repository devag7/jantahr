import { BillingService } from './billing.service';
import { resolveEntitlements } from './entitlements';

const DAY = 86_400_000;
const user = { companyId: 'c1', userId: 'u1', email: 'owner@acme.example' } as never;

/** A company 4 days into its 14-day trial, on a server with Razorpay (live keys) or the mock provider. */
function setup(provider: 'razorpay' | 'mock', o: Record<string, unknown> = {}) {
  const env: Record<string, string> = provider === 'razorpay'
    ? { RAZORPAY_KEY_ID: 'rzp_live_x', RAZORPAY_KEY_SECRET: 's', RAZORPAY_PLAN_IDS: JSON.stringify({ STANDARD_MONTHLY: 'plan_sm', STANDARD_ANNUAL: 'plan_sa' }) }
    : { BILLING_PROVIDER: 'mock' };
  const prev = process.env.EDITION;
  process.env.EDITION = 'cloud';
  const trialEndsAt = new Date(Date.now() + 10 * DAY);
  const sub: Record<string, unknown> = { id: 's1', companyId: 'c1', plan: 'FREE', status: 'TRIALING', cycle: 'MONTHLY', seats: 0, trialEndsAt, currentPeriodStart: null, currentPeriodEnd: null, provider: null, providerSubscriptionId: null, pendingPlan: null, pendingCycle: null, pendingSeats: null, ...o };
  const update = jest.fn(async ({ data }: { data: Record<string, unknown> }) => Object.assign(sub, data));
  const upsert = jest.fn(async ({ update: data }: { update: Record<string, unknown> }) => Object.assign(sub, data));
  const prisma = {
    subscription: { findUnique: jest.fn(async () => sub), update, upsert, findMany: jest.fn(async () => []), updateMany: jest.fn(async () => ({ count: 0 })) },
    employee: { count: jest.fn(async () => 1) },
    company: { findUniqueOrThrow: jest.fn(async () => ({ id: 'c1', name: 'Acme', state: 'Karnataka' })), findUnique: jest.fn(async () => ({ state: 'Karnataka' })) },
    billingInvoice: { findMany: jest.fn(async () => []), findUnique: jest.fn(async () => null) },
    $transaction: jest.fn(),
  };
  const notifyRoles = jest.fn(async () => undefined);
  const entitlements = { invalidate: jest.fn(), for: jest.fn(async () => ({ seatLimit: null })) };
  const service = new BillingService(prisma as never, { get: (k: string) => env[k] } as never, entitlements as never, { notifyRoles } as never);
  return { service, sub, update, upsert, prisma, notifyRoles, trialEndsAt, restore: () => { process.env.EDITION = prev; } };
}

describe('paying during the free trial keeps the trial days left', () => {
  const realFetch = global.fetch;
  afterEach(() => { global.fetch = realFetch; });

  it('asks Razorpay to make the first charge when the trial ends, not today', async () => {
    const { service, trialEndsAt, restore } = setup('razorpay');
    const fetch = jest.fn(async () => new Response(JSON.stringify({ id: 'sub_1', status: 'created' }), { status: 200 }));
    global.fetch = fetch as never;
    const co = await service.checkout(user, { plan: 'STANDARD', cycle: 'MONTHLY', seats: 10 } as never);
    const body = JSON.parse((fetch.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(body.start_at).toBe(Math.floor(trialEndsAt.getTime() / 1000));
    expect(co.startsAt).toEqual(trialEndsAt);
    restore();
  });

  it('starts at once when less than an hour of the trial is left, or after the trial', async () => {
    for (const o of [{ trialEndsAt: new Date(Date.now() + 30 * 60_000) }, { status: 'EXPIRED' }]) {
      const { service, restore } = setup('razorpay', o);
      const fetch = jest.fn(async () => new Response(JSON.stringify({ id: 'sub_1', status: 'created' }), { status: 200 }));
      global.fetch = fetch as never;
      const co = await service.checkout(user, { plan: 'STANDARD', cycle: 'MONTHLY', seats: 10 } as never);
      expect(JSON.parse((fetch.mock.calls[0] as unknown as [string, { body: string }])[1].body).start_at).toBeUndefined();
      expect(co.startsAt).toBeNull();
      restore();
    }
  });

  it('the card check at checkout schedules the plan: no invoice, the trial carries on, first charge date told', async () => {
    const { service, sub, trialEndsAt, prisma, notifyRoles, restore } = setup('mock');
    await service.checkout(user, { plan: 'STANDARD', cycle: 'MONTHLY', seats: 10 } as never);
    await service.confirm(user, {});
    expect(sub).toMatchObject({ status: 'TRIALING', plan: 'STANDARD', seats: 10, trialEndsAt, currentPeriodStart: trialEndsAt, pendingPlan: null });
    expect(prisma.$transaction).not.toHaveBeenCalled(); // no invoice is written
    expect(notifyRoles).toHaveBeenCalledWith('c1', ['SUPER_ADMIN'], expect.objectContaining({ title: expect.stringMatching(/^Standard plan starts on/) }));
    // a second purchase is refused while one is waiting
    await expect(service.checkout(user, { plan: 'STANDARD', cycle: 'ANNUAL', seats: 10 } as never)).rejects.toThrow(/already starts when the trial ends/);
    restore();
  });

  it('with Razorpay, trusts the subscription status: authenticated with a later start is scheduled', async () => {
    const start = Math.floor((Date.now() + 10 * DAY) / 1000);
    const { service, sub, prisma, restore } = setup('razorpay', { provider: 'razorpay', providerSubscriptionId: 'sub_1', pendingPlan: 'STANDARD', pendingCycle: 'MONTHLY', pendingSeats: 10 });
    global.fetch = jest.fn(async () => new Response(JSON.stringify({ id: 'sub_1', status: 'authenticated', start_at: start }), { status: 200 })) as never;
    const crypto = await import('crypto');
    const sig = crypto.createHmac('sha256', 's').update('pay_auth|sub_1').digest('hex');
    await service.confirm(user, { razorpay_payment_id: 'pay_auth', razorpay_subscription_id: 'sub_1', razorpay_signature: sig });
    expect(sub).toMatchObject({ status: 'TRIALING', plan: 'STANDARD', currentPeriodStart: new Date(start * 1000) });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    restore();
  });

  it('cancelling a plan that has not started calls it off in Razorpay at once and keeps the trial', async () => {
    const { service, sub, trialEndsAt, restore } = setup('razorpay', { plan: 'STANDARD', provider: 'razorpay', providerSubscriptionId: 'sub_1', currentPeriodStart: new Date(Date.now() + 10 * DAY) });
    const fetch = jest.fn(async () => new Response(JSON.stringify({ id: 'sub_1', status: 'cancelled' }), { status: 200 }));
    global.fetch = fetch as never;
    await service.cancel(user);
    expect(JSON.parse((fetch.mock.calls[0] as unknown as [string, { body: string }])[1].body)).toEqual({ cancel_at_cycle_end: 0 });
    expect(sub).toMatchObject({ status: 'TRIALING', plan: 'FREE', trialEndsAt, currentPeriodStart: null });
    restore();
  });

  it('the sweep neither ends nor nags a trial whose plan is already bought', async () => {
    const { service, prisma, restore } = setup('razorpay');
    await service.sweep();
    const filters = [...prisma.subscription.findMany.mock.calls, ...prisma.subscription.updateMany.mock.calls].map((c) => (c as unknown as [{ where: Record<string, unknown> }])[0].where);
    for (const w of filters.filter((x) => x.status === 'TRIALING' && x.trialEndsAt)) expect(w.plan).toBe('FREE');
    restore();
  });
});

describe('Razorpay events for a plan bought during the trial', () => {
  const apply = (service: BillingService, event: string, entity: Record<string, unknown>, payment?: Record<string, unknown>) =>
    (service as unknown as { applyRazorpayEvent: (b: unknown) => Promise<void> }).applyRazorpayEvent({ event, payload: { subscription: { entity: { id: 'sub_1', ...entity } }, ...(payment ? { payment: { entity: payment } } : {}) } });

  it('subscription.authenticated with a later start schedules the plan even before the browser confirms', async () => {
    const start = Math.floor((Date.now() + 10 * DAY) / 1000);
    const { service, sub, restore } = setup('razorpay', { providerSubscriptionId: 'sub_1', pendingPlan: 'STANDARD', pendingCycle: 'ANNUAL', pendingSeats: 10 });
    await apply(service, 'subscription.authenticated', { status: 'authenticated', quantity: 10, start_at: start });
    expect(sub).toMatchObject({ status: 'TRIALING', plan: 'STANDARD', cycle: 'ANNUAL', currentPeriodStart: new Date(start * 1000) });
    restore();
  });

  it('a failed first charge counts the payment grace period from the start date, not from a month later', async () => {
    const start = new Date(Date.now() - DAY);
    const { service, sub, restore } = setup('razorpay', { plan: 'STANDARD', seats: 10, providerSubscriptionId: 'sub_1', currentPeriodStart: start, currentPeriodEnd: new Date(start.getTime() + 30 * DAY) });
    await apply(service, 'subscription.pending', { status: 'pending', quantity: 10 });
    expect(sub).toMatchObject({ status: 'PAST_DUE', currentPeriodEnd: start });
    restore();
  });

  it('a cancellation before the first charge leaves the company on its trial', async () => {
    const { service, sub, trialEndsAt, restore } = setup('razorpay', { plan: 'STANDARD', seats: 10, providerSubscriptionId: 'sub_1', currentPeriodStart: new Date(Date.now() + 10 * DAY) });
    await apply(service, 'subscription.cancelled', { status: 'cancelled', quantity: 10, ended_at: Math.floor(Date.now() / 1000) });
    expect(sub).toMatchObject({ status: 'TRIALING', plan: 'FREE', trialEndsAt });
    restore();
  });
});

describe('entitlements of a plan bought during the trial', () => {
  const now = new Date('2026-09-27T10:00:00Z');
  const base = { plan: 'STANDARD' as const, status: 'TRIALING' as const, seats: 12, trialEndsAt: new Date('2026-10-05T00:00:00Z'), currentPeriodStart: new Date('2026-10-05T00:00:00Z'), currentPeriodEnd: new Date('2026-11-05T00:00:00Z'), lapsedPlan: 'PROFESSIONAL' as const };
  it('keeps the full trial until it ends and says when the plan starts', () => {
    const e = resolveEntitlements(base, now);
    expect(e.plan).toBe('PROFESSIONAL');
    expect(e.notice).toMatch(/8 days left\. Your Standard plan starts on 2026-10-05/);
    expect(e.upcomingPlan).toBe('STANDARD');
  });
  it('after the trial, the plan bought applies while its first charge comes through', () => {
    const e = resolveEntitlements(base, new Date('2026-10-05T06:00:00Z'));
    expect(e.plan).toBe('STANDARD');
    expect(e.seatLimit).toBe(12);
    expect(e.notice).toBeNull();
  });
});
