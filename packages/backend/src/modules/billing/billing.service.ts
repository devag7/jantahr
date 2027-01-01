import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, Optional, UnauthorizedException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BillingCycle, PlanCode, Prisma, Subscription } from '@prisma/client';
import * as crypto from 'crypto';
import { Type } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Cron } from '@nestjs/schedule';
import { isCloud } from '../../common/edition/edition';
import { runExclusive } from '../../common/utils/cron-lock';
import { inProcessJobs } from '../../common/utils/jobs-mode';
import { AuthSession, AuthUser } from '../../common/types';
import { isPlatformAdmin } from '../../common/utils/platform-admin';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { MailService } from '../notifications/mail.service';
import { EntitlementsService } from './entitlements.service';
import { gstFromInclusive, gstOnTaxable, invoiceNumber } from './gst';
import { FEATURES, PLANS, PlanKey, TRIAL_DAYS, TRIAL_PLAN, periodPricePaise, gstRateFor } from './plans';
import { RazorpayClient, RazorpayError, verifyCheckoutSignature, verifyWebhookSignature, RazorpayWebhook } from './razorpay';

import { errorMessage } from '../../common/utils/errors';
export class CheckoutDto {
  @IsIn(['STANDARD', 'PROFESSIONAL']) plan: 'STANDARD' | 'PROFESSIONAL';
  @IsEnum(BillingCycle) cycle: BillingCycle;
  @Type(() => Number) @IsInt() @Min(1) @Max(100000) seats: number;
}
export class ConfirmCheckoutDto {
  @IsOptional() @IsString() razorpay_payment_id?: string;
  @IsOptional() @IsString() razorpay_subscription_id?: string;
  @IsOptional() @IsString() razorpay_signature?: string;
}
export class SeatsDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(100000) seats: number;
}

type Provider = 'razorpay' | 'mock';
const DAY = 86_400_000;
const addPeriod = (from: Date, cycle: BillingCycle) => {
  const d = new Date(from);
  if (cycle === 'ANNUAL') d.setUTCFullYear(d.getUTCFullYear() + 1);
  else d.setUTCMonth(d.getUTCMonth() + 1);
  return d;
};

/** A webhook for a subscription JantaHR did not create. */
class UnknownSubscription extends Error {
  constructor(id: string) { super(`No subscription ${id}`); }
}
const UNKNOWN_SUBSCRIPTION_GRACE_MS = 60 * 60 * 1000;
/** Renewal not paid: Razorpay is retrying (PAST_DUE) or has stopped (HALTED), but the subscription there still exists. */
const UNPAID: string[] = ['PAST_DUE', 'HALTED'];
/** Events that end a subscription. */
const ENDED_EVENTS = ['subscription.cancelled', 'subscription.completed', 'subscription.halted'];

/** A plan paid for during the trial waits for the trial to end, unless less than this is left: then it starts now. */
const MIN_DEFERRAL_MS = 60 * 60 * 1000;
/** How long after a plan's start date its first charge may take before the company stops being treated as paying. */
const FIRST_CHARGE_GRACE_DAYS = 3;
/**
 * A plan bought during the free trial and waiting for it to end: the trial carries on, and the first charge (with the
 * first invoice) comes on `currentPeriodStart`, which is the trial's end. Kept as TRIALING with the plan chosen.
 */
export const isScheduled = (s: Pick<Subscription, 'status' | 'plan'> | null | undefined) => !!s && s.status === 'TRIALING' && s.plan !== 'FREE';
/** 5 October 2026, on the same calendar as the billing page (which shows the trial end the same way). */
const longDate = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const OTHER_ACCOUNT = 'This plan was set up on a different Razorpay account or mode (for example test mode before live payments were switched on), so it cannot be changed here. Choose a plan again to start a new subscription.';

/**
 * Cloud-edition subscriptions. Provider = Razorpay in production (RAZORPAY_* set) or `mock` for development and demos
 * (BILLING_PROVIDER=mock). Every state change is idempotent: webhooks may arrive twice, late or before the browser confirm.
 */
@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);
  private readonly provider: Provider | null;
  private readonly razorpay: RazorpayClient | null;
  private readonly sellerState: string;
  /** 0.18, or 0 when the seller has no GSTIN and so may not charge GST */
  private readonly gstRate: number;

  constructor(private prisma: PrismaService, private config: ConfigService, private entitlements: EntitlementsService, private notifications: NotificationsService, @Optional() private mail?: MailService) {
    const keyId = config.get<string>('RAZORPAY_KEY_ID');
    const keySecret = config.get<string>('RAZORPAY_KEY_SECRET');
    if (keyId && keySecret) {
      let planIds: Record<string, string> = {};
      try { planIds = JSON.parse(config.get<string>('RAZORPAY_PLAN_IDS') || '{}'); } catch { throw new Error('RAZORPAY_PLAN_IDS must be JSON, e.g. {"STANDARD_MONTHLY":"plan_..."}'); }
      this.razorpay = new RazorpayClient({ keyId, keySecret, planIds });
      this.provider = 'razorpay';
    } else {
      this.razorpay = null;
      this.provider = config.get('BILLING_PROVIDER') === 'mock' ? 'mock' : null;
    }
    this.sellerState = config.get<string>('BILLING_SELLER_STATE') || 'Karnataka';
    this.gstRate = gstRateFor(config.get<string>('BILLING_SELLER_GSTIN'));
  }

  /** Result of the last Razorpay self-check; a healthy answer is trusted for longer than a failing one. */
  private health: { at: number; problem: RazorpayError['kind'] | null } | null = null;

  /**
   * Whether a customer can pay right now. A rejected key or a missing plan makes every checkout fail, so the billing
   * page says so up front instead of failing after the customer has chosen a plan. Razorpay being slow or down is not
   * treated as a fault here: the checkout itself reports that.
   */
  async paymentsStatus(): Promise<{ ready: boolean; problem: 'credentials' | 'plans' | null }> {
    if (this.provider !== 'razorpay') return { ready: this.provider === 'mock', problem: null };
    const fresh = this.health && Date.now() - this.health.at < (this.health.problem ? 60_000 : 10 * 60_000);
    if (!fresh) {
      let problem: RazorpayError['kind'] | null = null;
      try { await this.razorpay!.verify(); } catch (e) {
        problem = e instanceof RazorpayError ? e.kind : 'unreachable';
        this.logger.error(`Razorpay self-check failed (${problem}): ${(e as Error).message}`);
      }
      this.health = { at: Date.now(), problem };
    }
    const problem = this.health!.problem;
    return problem === 'credentials' || problem === 'plans' ? { ready: false, problem } : { ready: true, problem: null };
  }

  /** Runs a Razorpay call and turns a failure into a response the customer can act on, never a bare 500. */
  private async viaRazorpay<T>(what: string, run: (client: RazorpayClient) => Promise<T>): Promise<T> {
    try { return await run(this.razorpay!); } catch (e) {
      if (!(e instanceof RazorpayError)) throw e;
      this.logger.error(`Razorpay ${what} failed (${e.kind}, ${e.status}): ${e.message}`);
      if (e.kind === 'rejected') throw new BadRequestException(`The payment provider did not accept this request: ${e.message}`);
      this.health = e.kind === 'unreachable' ? this.health : { at: Date.now(), problem: e.kind };
      throw new ServiceUnavailableException(e.kind === 'unreachable'
        ? 'The payment provider is not responding. Nothing was charged; please try again in a few minutes.'
        : 'Online payment is not available right now. Nothing was charged and your current plan is unchanged; please contact support.');
    }
  }

  /**
   * Which payment account a subscription belongs to: Razorpay keeps test-mode and live-mode subscriptions apart, so
   * a subscription created with test keys does not exist once the server runs on live keys (and the other way round).
   */
  private get accountTag(): string | null {
    if (this.provider !== 'razorpay') return this.provider;
    return this.config.get<string>('RAZORPAY_KEY_ID')?.startsWith('rzp_live_') ? 'razorpay' : 'razorpay_test';
  }

  /** True when the company's subscription was made on a different payment account (e.g. test mode before go-live). */
  private onOtherAccount(sub: Subscription | null): boolean {
    return !!sub?.providerSubscriptionId && !!sub.provider && sub.provider !== this.accountTag;
  }

  private requireCloud() {
    if (!isCloud()) throw new BadRequestException('Billing is not used in the self-hosted edition: every feature is already included.');
  }
  private requireProvider(): Provider {
    this.requireCloud();
    if (!this.provider) throw new BadRequestException('Payments are not configured on this server (set RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET).');
    return this.provider;
  }

  // ---------------------------------------------------------------------------
  // read

  catalogue() {
    return {
      edition: isCloud() ? 'cloud' : 'self_hosted',
      currency: 'INR',
      gstRate: this.gstRate,
      trialDays: TRIAL_DAYS,
      features: FEATURES,
      plans: Object.values(PLANS),
    };
  }

  async overview(companyId: string) {
    const [sub, ent, active, invoices, payments] = await Promise.all([
      this.prisma.subscription.findUnique({ where: { companyId } }),
      this.entitlements.for(companyId),
      this.prisma.employee.count({ where: { companyId, status: { not: 'LEFT' } } }),
      this.prisma.billingInvoice.findMany({ where: { companyId }, orderBy: { issuedAt: 'desc' }, take: 24 }),
      this.paymentsStatus(),
    ]);
    return {
      ...this.catalogue(),
      provider: this.provider,
      payments,
      /** the plan was bought on another payment account (test mode): it cannot be managed here, only replaced */
      subscriptionOnOtherAccount: this.onOtherAccount(sub),
      razorpayKeyId: this.provider === 'razorpay' ? this.config.get<string>('RAZORPAY_KEY_ID') : null,
      subscription: sub,
      entitlements: ent,
      usage: { activeEmployees: active, seatLimit: ent.seatLimit },
      invoices,
    };
  }

  // ---------------------------------------------------------------------------
  // lifecycle

  /** Every new cloud company starts on a Professional trial. Called inside the signup transaction. */
  static trialFor(companyId: string): Prisma.SubscriptionUncheckedCreateInput {
    return { companyId, plan: 'FREE', status: 'TRIALING', trialEndsAt: new Date(Date.now() + TRIAL_DAYS * DAY), lapsedPlan: TRIAL_PLAN as PlanCode };
  }

  async checkout(user: AuthUser, dto: CheckoutDto) {
    const provider = this.requireProvider();
    const def = PLANS[dto.plan];
    const active = await this.prisma.employee.count({ where: { companyId: user.companyId, status: { not: 'LEFT' } } });
    const minSeats = Math.max(def.minSeats, active);
    if (dto.seats < minSeats) throw new BadRequestException(`Choose at least ${minSeats} seats (${active} active employees; ${def.name} starts at ${def.minSeats}).`);
    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: user.companyId } });
    const existing = await this.prisma.subscription.findUnique({ where: { companyId: user.companyId } });
    if (existing?.status === 'ACTIVE' && existing.providerSubscriptionId && existing.plan !== 'FREE' && !this.onOtherAccount(existing)) {
      throw new BadRequestException('You already have an active subscription. Change seats or cancel it first.');
    }
    if (isScheduled(existing) && existing!.providerSubscriptionId && !this.onOtherAccount(existing)) {
      throw new BadRequestException(`Your ${PLANS[existing!.plan as PlanKey].name} plan already starts when the trial ends${existing!.currentPeriodStart ? `, on ${longDate(existing!.currentPeriodStart)}` : ''}. Cancel it first to choose a different plan.`);
    }
    // Paying during the trial keeps the rest of it: the first charge is on the day the trial would have ended.
    const startAt = this.deferredStart(existing);
    // A renewal that failed (PAST_DUE) or that Razorpay gave up on (HALTED) leaves the old subscription alive at
    // Razorpay, and the customer can still pay it from Razorpay's own emails. Stop it before starting the new one, so
    // the company is never charged for two plans.
    if (provider === 'razorpay' && existing?.providerSubscriptionId && UNPAID.includes(existing.status) && !this.onOtherAccount(existing)) {
      await this.stopReplaced(existing.providerSubscriptionId);
    }

    let providerSubscriptionId: string;
    if (provider === 'razorpay') {
      const r = await this.viaRazorpay('checkout', (c) => c.createSubscription({ plan: dto.plan, cycle: dto.cycle, seats: dto.seats, startAt, notes: { companyId: user.companyId, plan: dto.plan, cycle: dto.cycle } }));
      providerSubscriptionId = r.id;
    } else providerSubscriptionId = `mock_sub_${crypto.randomUUID()}`;

    await this.prisma.subscription.upsert({
      where: { companyId: user.companyId },
      create: { companyId: user.companyId, plan: 'FREE', status: 'ACTIVE', provider: this.accountTag, providerSubscriptionId, pendingPlan: dto.plan, pendingCycle: dto.cycle, pendingSeats: dto.seats },
      update: { provider: this.accountTag, providerSubscriptionId, pendingPlan: dto.plan, pendingCycle: dto.cycle, pendingSeats: dto.seats },
    });
    const taxable = periodPricePaise(dto.plan, dto.cycle, dto.seats);
    return {
      provider, subscriptionId: providerSubscriptionId,
      razorpayKeyId: provider === 'razorpay' ? this.config.get<string>('RAZORPAY_KEY_ID') : null,
      amount: gstOnTaxable(taxable, this.sellerState, company.state, this.gstRate),
      /** when the first charge is made: the end of the free trial, or null for today */
      startsAt: startAt,
      prefill: { name: company.name, email: user.email },
    };
  }

  /** When a plan bought now should start: the end of a running free trial (null = start today). */
  private deferredStart(sub: Subscription | null, now = new Date()): Date | null {
    if (!sub || sub.status !== 'TRIALING' || sub.plan !== 'FREE' || !sub.trialEndsAt) return null;
    return sub.trialEndsAt.getTime() - now.getTime() > MIN_DEFERRAL_MS ? sub.trialEndsAt : null;
  }

  /**
   * Whether the checkout just completed only checked the payment method, with the first charge still to come. Razorpay
   * says so itself (status `authenticated`, `start_at` ahead); if it cannot be asked, assume the charge is still to come
   * when the trial is running, so a ₹5 card check is never invoiced as a full period (the charge webhook activates the
   * plan either way).
   */
  private async firstChargeLater(sub: Subscription, provider: Provider): Promise<Date | null> {
    if (provider === 'mock') return this.deferredStart(sub);
    try {
      const r = await this.razorpay!.fetchSubscription(sub.providerSubscriptionId!);
      return r.status === 'authenticated' && r.start_at && r.start_at * 1000 > Date.now() ? new Date(r.start_at * 1000) : null;
    } catch (e) {
      this.logger.error(`Razorpay subscription lookup failed after checkout: ${errorMessage(e)}`);
      return sub.status === 'TRIALING' && sub.plan === 'FREE' && sub.trialEndsAt && sub.trialEndsAt > new Date() ? sub.trialEndsAt : null;
    }
  }

  /**
   * The payment method is in place and the plan starts when the trial ends. Nothing is invoiced now: the first invoice
   * comes with the first charge (`subscription.charged`). Idempotent: the browser and the webhook both land here.
   */
  private async schedule(sub: Subscription, p: { plan: PlanCode; cycle: BillingCycle; seats: number; start: Date }) {
    if (isScheduled(sub) && sub.currentPeriodStart?.getTime() === p.start.getTime()) return;
    await this.prisma.subscription.update({
      where: { id: sub.id },
      data: { plan: p.plan, cycle: p.cycle, seats: p.seats, currentPeriodStart: p.start, currentPeriodEnd: addPeriod(p.start, p.cycle), cancelAtPeriodEnd: false, pendingPlan: null, pendingCycle: null, pendingSeats: null },
    });
    this.entitlements.invalidate(sub.companyId);
    const company = await this.prisma.company.findUnique({ where: { id: sub.companyId }, select: { state: true } });
    const total = gstOnTaxable(periodPricePaise(p.plan as PlanKey, p.cycle, p.seats), this.sellerState, company?.state ?? null, this.gstRate).totalPaise;
    await this.notifications.notifyRoles(sub.companyId, ['SUPER_ADMIN'], {
      title: `${PLANS[p.plan as PlanKey].name} plan starts on ${longDate(p.start)}`,
      message: `Your free trial carries on until then. The first charge, ₹${(total / 100).toLocaleString('en-IN')} for ${p.seats} seats billed ${p.cycle === 'ANNUAL' ? 'yearly' : 'monthly'}, is on ${longDate(p.start)}; nothing else is charged before that.`,
      type: 'BILLING', link: '/hr/billing', email: true,
    });
  }

  /** A plan waiting for the trial to end was called off: the company is back on the plain trial. */
  private async unschedule(sub: Subscription) {
    const updated = await this.prisma.subscription.update({ where: { id: sub.id }, data: { plan: 'FREE', currentPeriodStart: null, currentPeriodEnd: null, cancelAtPeriodEnd: false, pendingPlan: null, pendingCycle: null, pendingSeats: null } });
    this.entitlements.invalidate(sub.companyId);
    return updated;
  }

  /**
   * Cancels, at once, a subscription that a new checkout replaces. If Razorpay refuses because it has already ended,
   * the checkout goes on; if Razorpay can not be reached, the checkout stops, because a second subscription must not be
   * started while the first one might still charge.
   */
  private async stopReplaced(subscriptionId: string) {
    await this.viaRazorpay('cancelling the unpaid subscription', async (c) => {
      try { return await c.cancel(subscriptionId, false); } catch (e) {
        if (e instanceof RazorpayError && e.kind === 'rejected') { this.logger.warn(`Unpaid subscription ${subscriptionId} was not cancelled, as Razorpay says: ${e.message}`); return null; }
        throw e;
      }
    });
  }

  /** Browser confirmation after checkout. Razorpay: signature verified; mock: accepted directly (dev only). */
  async confirm(user: AuthUser, dto: ConfirmCheckoutDto) {
    const provider = this.requireProvider();
    const sub = await this.prisma.subscription.findUnique({ where: { companyId: user.companyId } });
    if (!sub?.providerSubscriptionId) throw new BadRequestException('No checkout in progress');
    let paymentId: string;
    if (provider === 'razorpay') {
      if (dto.razorpay_subscription_id !== sub.providerSubscriptionId) throw new BadRequestException('Subscription does not match the checkout');
      const ok = verifyCheckoutSignature({ paymentId: dto.razorpay_payment_id || '', subscriptionId: sub.providerSubscriptionId, signature: dto.razorpay_signature || '' }, this.config.get<string>('RAZORPAY_KEY_SECRET')!);
      if (!ok) throw new UnauthorizedException('Payment signature could not be verified');
      paymentId = dto.razorpay_payment_id!;
    } else paymentId = `mock_pay_${crypto.randomUUID()}`;
    if (!sub.pendingPlan) {
      // Razorpay's webhook usually lands before the browser returns, and has already activated the plan and issued
      // the invoice: the payment is done, so this confirmation succeeds rather than reporting a missing checkout.
      if ((sub.status === 'ACTIVE' || isScheduled(sub)) && sub.plan !== 'FREE') return this.overview(user.companyId);
      throw new BadRequestException('No checkout in progress');
    }
    const later = await this.firstChargeLater(sub, provider);
    if (later) {
      await this.schedule(sub, { plan: sub.pendingPlan, cycle: sub.pendingCycle ?? 'MONTHLY', seats: sub.pendingSeats ?? 1, start: later });
      return this.overview(user.companyId);
    }
    const taxable = periodPricePaise(sub.pendingPlan as PlanKey, sub.pendingCycle ?? 'MONTHLY', sub.pendingSeats ?? 1);
    const total = Math.round(taxable * (1 + this.gstRate));
    await this.activate(sub, { plan: sub.pendingPlan, cycle: sub.pendingCycle ?? 'MONTHLY', seats: sub.pendingSeats ?? 1, start: new Date(), paymentId, totalPaise: total, provider });
    return this.overview(user.companyId);
  }

  private async activate(sub: Subscription, p: { plan: PlanCode; cycle: BillingCycle; seats: number; start: Date; end?: Date; paymentId: string; totalPaise: number; provider: string }) {
    const end = p.end ?? addPeriod(p.start, p.cycle);
    await this.prisma.subscription.update({
      where: { id: sub.id },
      data: { plan: p.plan, cycle: p.cycle, seats: p.seats, status: 'ACTIVE', trialEndsAt: null, currentPeriodStart: p.start, currentPeriodEnd: end, cancelAtPeriodEnd: false, lapsedPlan: p.plan, pendingPlan: null, pendingCycle: null, pendingSeats: null },
    });
    await this.recordInvoice(sub.companyId, { plan: p.plan, cycle: p.cycle, seats: p.seats, periodStart: p.start, periodEnd: end, totalPaise: p.totalPaise, provider: p.provider, paymentId: p.paymentId });
    this.entitlements.invalidate(sub.companyId);
    await this.notifications.notifyRoles(sub.companyId, ['SUPER_ADMIN'], { title: `${PLANS[p.plan as PlanKey].name} plan is active`, message: `${p.seats} seats, billed ${p.cycle === 'ANNUAL' ? 'yearly' : 'monthly'}. Your invoice is under Billing.`, type: 'BILLING', link: '/hr/billing' });
  }

  private async recordInvoice(companyId: string, p: { plan: PlanCode; cycle: BillingCycle; seats: number; periodStart: Date; periodEnd: Date; totalPaise: number; provider: string; paymentId: string }) {
    if (await this.prisma.billingInvoice.findUnique({ where: { providerPaymentId: p.paymentId } })) return;
    const company = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId } });
    const gst = gstFromInclusive(p.totalPaise, this.sellerState, company.state, this.gstRate);
    // sequential numbering: serialised by a transaction-scoped advisory lock
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(918273645)`;
      const issuedAt = new Date();
      const fyStart = new Date(Date.UTC(issuedAt.getUTCMonth() < 3 ? issuedAt.getUTCFullYear() - 1 : issuedAt.getUTCFullYear(), 3, 1));
      const seq = (await tx.billingInvoice.count({ where: { issuedAt: { gte: fyStart } } })) + 1;
      await tx.billingInvoice.create({
        data: {
          companyId, number: invoiceNumber(issuedAt, seq), plan: p.plan, cycle: p.cycle, seats: p.seats, periodStart: p.periodStart, periodEnd: p.periodEnd,
          taxablePaise: gst.taxablePaise, cgstPaise: gst.cgstPaise, sgstPaise: gst.sgstPaise, igstPaise: gst.igstPaise, totalPaise: gst.totalPaise,
          buyerName: company.legalName || company.name, buyerGstin: company.gstin, buyerState: company.state, provider: p.provider, providerPaymentId: p.paymentId, issuedAt,
        },
      });
    });
  }

  async changeSeats(user: AuthUser, seats: number) {
    const provider = this.requireProvider();
    const sub = await this.prisma.subscription.findUnique({ where: { companyId: user.companyId } });
    if (!sub || sub.status !== 'ACTIVE' || sub.plan === 'FREE') throw new BadRequestException('Seats can be changed on an active paid plan');
    const active = await this.prisma.employee.count({ where: { companyId: user.companyId, status: { not: 'LEFT' } } });
    const min = Math.max(PLANS[sub.plan as PlanKey].minSeats, active);
    if (seats < min) throw new BadRequestException(`You need at least ${min} seats`);
    // adding seats applies now (prorated by the provider); removing seats applies at renewal
    const atCycleEnd = seats < sub.seats;
    if (this.onOtherAccount(sub)) throw new BadRequestException(OTHER_ACCOUNT);
    if (provider === 'razorpay' && sub.providerSubscriptionId) await this.viaRazorpay('seat change', (c) => c.update(sub.providerSubscriptionId!, { seats, atCycleEnd }));
    const updated = await this.prisma.subscription.update({ where: { id: sub.id }, data: atCycleEnd ? { pendingSeats: seats } : { seats } });
    this.entitlements.invalidate(user.companyId);
    return { subscription: updated, appliesAt: atCycleEnd ? updated.currentPeriodEnd : new Date() };
  }

  async cancel(user: AuthUser) {
    const provider = this.requireProvider();
    const sub = await this.prisma.subscription.findUnique({ where: { companyId: user.companyId } });
    if (isScheduled(sub) && !this.onOtherAccount(sub)) {
      // nothing has been charged yet: call the subscription off now and carry on with the trial
      if (provider === 'razorpay' && sub!.providerSubscriptionId) await this.viaRazorpay('cancellation', (c) => c.cancel(sub!.providerSubscriptionId!, false));
      return this.unschedule(sub!);
    }
    if (!sub || sub.plan === 'FREE' || !['ACTIVE', 'PAST_DUE'].includes(sub.status)) throw new BadRequestException('There is no paid subscription to cancel');
    if (this.onOtherAccount(sub)) throw new BadRequestException(OTHER_ACCOUNT);
    if (provider === 'razorpay' && sub.providerSubscriptionId) await this.viaRazorpay('cancellation', (c) => c.cancel(sub.providerSubscriptionId!, true));
    const updated = await this.prisma.subscription.update({ where: { id: sub.id }, data: { status: 'CANCELLED', cancelAtPeriodEnd: true, lapsedPlan: sub.plan } });
    this.entitlements.invalidate(user.companyId);
    return updated;
  }

  // ---------------------------------------------------------------------------
  // webhooks (API endpoint and the `billing-webhook` Supabase Edge Function both land here)

  async receiveRazorpayWebhook(rawBody: Buffer | undefined, signature: string | undefined, eventId: string | undefined) {
    const secret = this.config.get<string>('RAZORPAY_WEBHOOK_SECRET');
    if (!secret) throw new BadRequestException('Webhook secret not configured');
    if (!rawBody || !verifyWebhookSignature(rawBody, signature, secret)) throw new UnauthorizedException('Invalid webhook signature');
    const payload = JSON.parse(rawBody.toString('utf8'));
    const id = eventId || crypto.createHash('sha256').update(rawBody).digest('hex').slice(0, 64);
    await this.prisma.billingEvent.upsert({ where: { id }, create: { id, provider: 'razorpay', type: String(payload.event || 'unknown').slice(0, 80), payload, receivedVia: 'api' }, update: {} });
    await this.processInbox();
    return { ok: true };
  }

  /** Applies unprocessed webhook events in arrival order. Safe to run concurrently (advisory lock) and repeatedly. */
  async processInbox(): Promise<{ processed: number; failed: number }> {
    let processed = 0;
    let failed = 0;
    await this.prisma.$transaction(async (tx) => {
      const [{ locked }] = await tx.$queryRaw<{ locked: boolean }[]>`SELECT pg_try_advisory_xact_lock(918273646) AS locked`;
      if (!locked) return;
      const events = await tx.billingEvent.findMany({ where: { processedAt: null }, orderBy: { createdAt: 'asc' }, take: 100 });
      for (const ev of events) {
        try {
          await this.applyRazorpayEvent(ev.payload as unknown as RazorpayWebhook);
          await tx.billingEvent.update({ where: { id: ev.id }, data: { processedAt: new Date(), error: null } });
          processed++;
        } catch (e) {
          // A subscription made outside JantaHR (in the Razorpay dashboard, or a check run with the API keys) never
          // gets a row here. Retry for a while in case the event outran the checkout, then set it aside.
          const stale = e instanceof UnknownSubscription && Date.now() - ev.createdAt.getTime() > UNKNOWN_SUBSCRIPTION_GRACE_MS;
          if (stale) processed++; else failed++;
          if (!ev.error && !stale) await this.alertOperator(null, 'A Razorpay event could not be applied', `Event ${ev.id}: ${errorMessage(e)}. It is retried every 10 minutes.`);
          await tx.billingEvent.update({ where: { id: ev.id }, data: { error: `${stale ? 'ignored: ' : ''}${errorMessage(e)}`.slice(0, 2000), ...(stale ? { processedAt: new Date() } : {}) } });
        }
      }
    }, { timeout: 60_000 });
    return { processed, failed };
  }

  private async applyRazorpayEvent(body: RazorpayWebhook) {
    const entity = body?.payload?.subscription?.entity;
    if (!entity?.id) return; // not a subscription event
    const sub = await this.prisma.subscription.findUnique({ where: { providerSubscriptionId: entity.id } });
    if (!sub) {
      // The end of a subscription that a newer checkout replaced (see stopReplaced): nothing here refers to it any more.
      if (ENDED_EVENTS.includes(body.event) && await this.replacedByNewer(entity)) return;
      throw new UnknownSubscription(entity.id);
    }
    const ts = (s?: number | null) => (s ? new Date(s * 1000) : undefined);
    const plan = (sub.pendingPlan ?? sub.plan) as PlanCode;
    const cycle = (sub.pendingCycle ?? sub.cycle) as BillingCycle;
    const seats = Number(entity.quantity) || sub.pendingSeats || sub.seats;
    switch (body.event) {
      case 'subscription.authenticated': {
        // the payment method was checked and the first charge waits for `start_at` (the end of the trial)
        const start = ts(entity.start_at);
        if (sub.status === 'TRIALING' && sub.pendingPlan && start && start.getTime() > Date.now()) await this.schedule(sub, { plan: sub.pendingPlan, cycle, seats, start });
        break;
      }
      case 'subscription.activated':
      case 'subscription.charged':
      case 'subscription.resumed': {
        const payment = body.payload?.payment?.entity;
        if (payment?.id) {
          await this.activate(sub, { plan, cycle, seats, start: ts(entity.current_start) ?? new Date(), end: ts(entity.current_end), paymentId: payment.id, totalPaise: Number(payment.amount), provider: 'razorpay' });
        } else {
          await this.prisma.subscription.update({ where: { id: sub.id }, data: { status: 'ACTIVE', currentPeriodStart: ts(entity.current_start), currentPeriodEnd: ts(entity.current_end) } });
        }
        break;
      }
      case 'subscription.pending':
        // a plan's first charge (at the end of the trial) failed: the grace period counts from that day, not from the
        // end of the period that was never paid for
        await this.prisma.subscription.update({ where: { id: sub.id }, data: { status: 'PAST_DUE', ...(isScheduled(sub) ? { currentPeriodEnd: sub.currentPeriodStart ?? sub.trialEndsAt } : {}) } });
        await this.notifications.notifyRoles(sub.companyId, ['SUPER_ADMIN'], { title: 'Payment failed', message: 'Your subscription renewal did not go through. Update the payment method to keep paid modules.', type: 'BILLING', link: '/hr/billing', email: true });
        await this.alertOperator(sub.companyId, 'Payment failed', `The ${sub.plan} renewal did not go through. Razorpay will retry; the company's Super Admin was asked to update the payment method.`);
        break;
      case 'subscription.halted':
        await this.prisma.subscription.update({ where: { id: sub.id }, data: { status: 'HALTED', lapsedPlan: sub.plan } });
        await this.alertOperator(sub.companyId, 'Subscription stopped after failed payments', `Razorpay gave up retrying the ${sub.plan} renewal, so the paid modules are now off for this company.`);
        break;
      case 'subscription.cancelled':
      case 'subscription.completed':
        // Still in the trial: nothing was charged, so the company simply carries on with the trial (this is also the
        // echo of cancelling a plan that was waiting for the trial to end, or of an abandoned checkout).
        if (sub.status === 'TRIALING') {
          if (isScheduled(sub)) await this.unschedule(sub);
          break;
        }
        // Cancelled immediately (for example with a refund from the Razorpay dashboard): access ends when the
        // subscription did, not at the end of the period that was paid for.
        await this.prisma.subscription.update({ where: { id: sub.id }, data: { status: 'CANCELLED', lapsedPlan: sub.plan, cancelAtPeriodEnd: false, currentPeriodEnd: ts(entity.ended_at) ?? ts(entity.current_end) ?? sub.currentPeriodEnd } });
        if (body.event === 'subscription.cancelled') await this.alertOperator(sub.companyId, 'Subscription cancelled', `The ${sub.plan} subscription was cancelled in Razorpay.`);
        break;
      case 'subscription.updated':
        await this.prisma.subscription.update({ where: { id: sub.id }, data: { seats, pendingSeats: null } });
        break;
      default:
        break;
    }
    this.entitlements.invalidate(sub.companyId);
  }

  /** True when the subscription's company (from the notes JantaHR sets at checkout) has since moved to another one. */
  private async replacedByNewer(entity: { id: string; notes?: Record<string, string> | null }): Promise<boolean> {
    const companyId = entity.notes?.companyId;
    if (!companyId) return false;
    const current = await this.prisma.subscription.findUnique({ where: { companyId } });
    return !!current?.providerSubscriptionId && current.providerSubscriptionId !== entity.id;
  }

  // ---------------------------------------------------------------------------
  // scheduled

  @Cron('0 3 * * *', { timeZone: 'Asia/Kolkata' })
  async sweepTick() {
    if (inProcessJobs()) await runExclusive(this.prisma, 'billing-sweep', () => this.sweep()).catch((e) => this.logger.error(`billing sweep failed: ${e.message}`));
  }

  @Cron('*/10 * * * *')
  async inboxTick() {
    if (inProcessJobs() && isCloud()) await this.processInbox().catch((e) => this.logger.error(`billing inbox failed: ${e.message}`));
  }

  /** Daily: end expired trials and finished cancellations, warn admins 3 days and 1 day before a trial ends and when it ends. */
  async sweep(now = new Date()) {
    if (!isCloud()) return { expiredTrials: 0, endedCancellations: 0, reminders: 0 };
    // a plan bought during the trial is not an ending trial: its first charge is due instead (handled below)
    const ending = await this.prisma.subscription.findMany({ where: { status: 'TRIALING', plan: 'FREE', trialEndsAt: { lt: now } }, select: { companyId: true } });
    const expired = await this.prisma.subscription.updateMany({ where: { status: 'TRIALING', plan: 'FREE', trialEndsAt: { lt: now } }, data: { status: 'EXPIRED' } });
    for (const s of ending) {
      await this.notifications.notifyRoles(s.companyId, ['SUPER_ADMIN'], { title: 'Your free trial has ended', message: 'Paid modules are now read-only; payroll stays free for up to 10 employees. Choose a plan to switch everything back on. Nothing is deleted.', type: 'BILLING', link: '/hr/billing', email: true });
      await this.alertOperator(s.companyId, 'Free trial ended', 'The trial ended without a plan, so payroll and the other paid modules are now off for this company.');
    }
    const ended = await this.prisma.subscription.updateMany({ where: { status: 'CANCELLED', currentPeriodEnd: { lt: now } }, data: { status: 'EXPIRED' } });
    const soon = await this.prisma.subscription.findMany({ where: { status: 'TRIALING', plan: 'FREE', trialEndsAt: { gte: new Date(now.getTime() + 2 * DAY), lt: new Date(now.getTime() + 3 * DAY) } } });
    for (const s of soon) {
      await this.notifications.notifyRoles(s.companyId, ['SUPER_ADMIN'], { title: 'Your trial ends in 3 days', message: 'Choose a plan to keep payroll and the other paid modules. Your data stays safe either way.', type: 'BILLING', link: '/hr/billing', email: true });
      await this.alertOperator(s.companyId, 'Free trial ends in 3 days', `The trial ends on ${s.trialEndsAt?.toISOString().slice(0, 10)}. Without a plan, payroll and the other paid modules switch off.`);
    }
    const tomorrow = await this.prisma.subscription.findMany({ where: { status: 'TRIALING', plan: 'FREE', trialEndsAt: { gte: now, lt: new Date(now.getTime() + DAY) } } });
    for (const s of tomorrow) {
      await this.notifications.notifyRoles(s.companyId, ['SUPER_ADMIN'], { title: 'Your trial ends tomorrow', message: 'Choose a plan today to keep payroll and the other paid modules running without a break. Your data stays safe either way.', type: 'BILLING', link: '/hr/billing', email: true });
    }
    await this.firstChargesDue(now);
    return { expiredTrials: expired.count, endedCancellations: ended.count, reminders: soon.length + (tomorrow?.length ?? 0) };
  }

  /**
   * Plans bought during the trial whose start date has passed. Razorpay charges them itself and its webhook makes them
   * ACTIVE; the mock provider has no one to charge, so its plans start here. A plan whose first charge has not arrived
   * a few days after its start date stops counting as paid and the operator is told.
   */
  private async firstChargesDue(now: Date) {
    const due = await this.prisma.subscription.findMany({ where: { status: 'TRIALING', plan: { not: 'FREE' }, currentPeriodStart: { lt: now } } });
    for (const s of due) {
      if (this.provider === 'mock' && s.provider === 'mock') {
        const taxable = periodPricePaise(s.plan as PlanKey, s.cycle, s.seats);
        await this.activate(s, { plan: s.plan, cycle: s.cycle, seats: s.seats, start: s.currentPeriodStart!, paymentId: `mock_pay_${crypto.randomUUID()}`, totalPaise: Math.round(taxable * (1 + this.gstRate)), provider: 'mock' });
      } else if (now.getTime() - s.currentPeriodStart!.getTime() > FIRST_CHARGE_GRACE_DAYS * DAY) {
        await this.prisma.subscription.update({ where: { id: s.id }, data: { status: 'EXPIRED', lapsedPlan: s.plan } });
        this.entitlements.invalidate(s.companyId);
        await this.alertOperator(s.companyId, 'First payment never arrived', `The ${s.plan} plan was due to start on ${s.currentPeriodStart!.toISOString().slice(0, 10)} after the trial, but no charge has come from Razorpay, so the paid modules are now off. Check the subscription in the Razorpay dashboard.`);
      }
    }
  }

  /**
   * Emails the people who run JantaHR (OPS_ALERT_EMAIL, else SUPPORT_EMAIL) about money: failed or stopped payments,
   * cancellations, trials ending, and Razorpay events that could not be applied. Never throws, so an alert can not
   * break the billing step that raised it.
   */
  async alertOperator(companyId: string | null, subject: string, detail: string) {
    try {
      const to = this.config.get<string>('OPS_ALERT_EMAIL') || this.config.get<string>('SUPPORT_EMAIL');
      if (!to || !this.mail) return;
      const name = companyId ? (await this.prisma.company.findUnique({ where: { id: companyId }, select: { name: true } }))?.name ?? companyId : 'JantaHR billing';
      const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
      await this.mail.send(to, `[JantaHR] ${subject}: ${name}`.replace(/[\r\n]+/g, ' '), `<p><b>${esc(name)}</b></p><p>${esc(detail)}</p>`);
    } catch (e) {
      this.logger.error(`operator alert failed: ${errorMessage(e)}`);
    }
  }

  // ---------------------------------------------------------------------------
  // operator view

  async tenants(user: AuthUser, session: AuthSession | undefined) {
    if (!isPlatformAdmin(this.config.get<string>('PLATFORM_ADMIN_EMAILS'), user, session)) throw new ForbiddenException();
    const companies = await this.prisma.company.findMany({ select: { id: true, name: true, state: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 500 });
    const subs = await this.prisma.subscription.findMany({ where: { companyId: { in: companies.map((c) => c.id) } } });
    const counts = await this.prisma.employee.groupBy({ by: ['companyId'], where: { status: { not: 'LEFT' } }, _count: true });
    const bySub = new Map(subs.map((s) => [s.companyId, s]));
    const byCount = new Map(counts.map((c) => [c.companyId, c._count]));
    const rows = companies.map((c) => {
      const s = bySub.get(c.id);
      const mrr = s && s.status === 'ACTIVE' && PLANS[s.plan as PlanKey].pricePaise ? Math.round(periodPricePaise(s.plan as PlanKey, s.cycle, s.seats) / (s.cycle === 'ANNUAL' ? 12 : 1)) : 0;
      return { ...c, employees: byCount.get(c.id) ?? 0, plan: s?.plan ?? 'FREE', status: s?.status ?? 'ACTIVE', seats: s?.seats ?? 0, trialEndsAt: s?.trialEndsAt ?? null, mrrPaise: mrr };
    });
    return { tenants: rows, totals: { tenants: rows.length, paying: rows.filter((r) => r.mrrPaise > 0).length, mrrPaise: rows.reduce((a, r) => a + r.mrrPaise, 0) } };
  }

  async invoice(companyId: string, id: string) {
    const inv = await this.prisma.billingInvoice.findFirst({ where: { id, companyId } });
    if (!inv) throw new NotFoundException('Invoice not found');
    return inv;
  }
}
