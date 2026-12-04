import { inProcessJobs } from '../../common/utils/jobs-mode';
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { LeaveType, Prisma, LeaveAllocation } from '@prisma/client';
import { num, round2 } from '../../common/utils/money';
import { addDays, diffDays, todayIST, utcDate } from '../../common/utils/dates';
import { runExclusive } from '../../common/utils/cron-lock';
import { leaveYearBounds, leaveYearOf, monthStartsBetween } from './leave-year';
import { PrismaService } from '../../prisma/prisma.service';

import { errorMessage } from '../../common/utils/errors';
type Db = PrismaService | Prisma.TransactionClient;

const roundHalf = (n: number) => Math.round(n * 2) / 2;

@Injectable()
export class LeaveAllocationService {
  private readonly logger = new Logger(LeaveAllocationService.name);
  constructor(private prisma: PrismaService) {}

  /** Leave year `year` (named by the calendar year it starts in) for a company's pattern; January start by default. */
  yearBounds(year: number, startMonth = 1) {
    return leaveYearBounds(startMonth, year);
  }

  /** The month a company's leave year starts in (1 = January, 4 = April). */
  async startMonthOf(companyId: string): Promise<number> {
    const c = await this.prisma.company.findUnique({ where: { id: companyId }, select: { leaveYearStartMonth: true } });
    return c?.leaveYearStartMonth ?? 1;
  }

  /** The leave year a date falls in, for a company. */
  async leaveYearFor(companyId: string, date: Date): Promise<number> {
    return leaveYearOf(await this.startMonthOf(companyId), date);
  }

  /** Called when an employee record is created: assign default policy and allocate for the joining year. */
  async onEmployeeJoined(employeeId: string) {
    const emp = await this.prisma.employee.findUniqueOrThrow({ where: { id: employeeId } });
    const policy = await this.prisma.leavePolicy.findFirst({ where: { companyId: emp.companyId, isActive: true }, orderBy: { createdAt: 'asc' } });
    if (!policy) return;
    await this.prisma.leavePolicyAssignment.upsert({
      where: { leavePolicyId_employeeId_effectiveFrom: { leavePolicyId: policy.id, employeeId, effectiveFrom: emp.dateOfJoining } },
      create: { leavePolicyId: policy.id, employeeId, companyId: emp.companyId, effectiveFrom: emp.dateOfJoining }, update: {},
    });
    const today = todayIST();
    await this.allocateForEmployee(employeeId, await this.leaveYearFor(emp.companyId, emp.dateOfJoining > today ? emp.dateOfJoining : today));
  }

  private async currentPolicy(db: Db, employeeId: string, asOf: Date) {
    const a = await db.leavePolicyAssignment.findFirst({
      where: { employeeId, effectiveFrom: { lte: asOf } }, orderBy: { effectiveFrom: 'desc' },
      include: { leavePolicy: { include: { details: { include: { leaveType: true } } } } },
    });
    return a?.leavePolicy ?? null;
  }

  /** Idempotent allocation for leave year `year` incl. carry-forward from the previous year. Safe to re-run. */
  async allocateForEmployee(employeeId: string, year: number) {
    const emp = await this.prisma.employee.findUniqueOrThrow({ where: { id: employeeId } });
    const { from, to } = this.yearBounds(year, await this.startMonthOf(emp.companyId));
    const policy = await this.currentPolicy(this.prisma, employeeId, to);
    if (!policy) return [];
    const results: LeaveAllocation[] = [];

    for (const d of policy.details) {
      const lt = d.leaveType;
      if (lt.applicableGender && lt.applicableGender !== emp.gender) continue;
      if (lt.isLWP || lt.isCompensatory) continue;

      const annual = num(d.annualAllocation);
      let fresh = annual;
      const accrualMonths: Date[] = [];
      if (lt.isEarnedLeave) {
        // accrued monthly: credit every month already elapsed in this leave year (joiners after the 15th start next month)
        for (const ms of monthStartsBetween(from, to, todayIST())) {
          if (emp.dateOfJoining > addDays(utcDate(ms.getUTCFullYear(), ms.getUTCMonth() + 2, 1), -1)) continue;
          if (emp.dateOfJoining >= ms && emp.dateOfJoining.getUTCDate() > 15) continue;
          accrualMonths.push(ms);
        }
        const cap = lt.maxDaysAllowed === null ? Infinity : num(lt.maxDaysAllowed);
        fresh = Math.min(cap, round2((annual / 12) * accrualMonths.length));
      } else if (!lt.applicableGender && annual >= 10 && emp.dateOfJoining > from) {
        const daysLeft = Math.max(0, diffDays(to, emp.dateOfJoining) + 1);
        fresh = roundHalf((annual * daysLeft) / 365);
      }

      let carry = 0;
      if (lt.isCarryForward) carry = await this.carryForwardFor(employeeId, lt, from);

      // any allocation already covering part of this year counts: the year a company switched pattern is a stretched one
      const existing = await this.prisma.leaveAllocation.findFirst({ where: { employeeId, leaveTypeId: lt.id, fromDate: { lte: to }, toDate: { gte: from } } });
      if (existing) {
        // keep accrued/manual credit; only refresh the policy portion when nothing has been used yet
        results.push(existing);
        continue;
      }
      const alloc = await this.prisma.$transaction(async (tx) => {
        const a = await tx.leaveAllocation.create({
          data: { employeeId, leaveTypeId: lt.id, companyId: emp.companyId, fromDate: from, toDate: to, newLeavesAllocated: fresh, carryForwardedLeaves: carry, totalLeavesAllocated: fresh + carry },
        });
        if (lt.isEarnedLeave) {
          const per = accrualMonths.length ? round2(fresh / accrualMonths.length) : 0;
          for (const ms of accrualMonths) {
            await tx.leaveLedgerEntry.create({ data: { employeeId, leaveTypeId: lt.id, transactionType: 'ACCRUAL', leaves: per, fromDate: ms, toDate: addDays(utcDate(ms.getUTCFullYear(), ms.getUTCMonth() + 2, 1), -1) } });
          }
        } else if (fresh) await tx.leaveLedgerEntry.create({ data: { employeeId, leaveTypeId: lt.id, transactionType: 'ALLOCATION', leaves: fresh, fromDate: from, toDate: to } });
        if (carry) await tx.leaveLedgerEntry.create({ data: { employeeId, leaveTypeId: lt.id, transactionType: 'CARRY_FORWARD', leaves: carry, fromDate: from, toDate: to, isCarryForward: true } });
        return a;
      });
      results.push(alloc);
    }
    return results;
  }

  /** What carries into a year starting `from`: the balance of the allocation that ended just before it. */
  private async carryForwardFor(employeeId: string, lt: LeaveType, from: Date): Promise<number> {
    const a = await this.prisma.leaveAllocation.findFirst({ where: { employeeId, leaveTypeId: lt.id, toDate: addDays(from, -1) }, orderBy: { fromDate: 'desc' } });
    if (!a) return 0;
    const balance = num(a.totalLeavesAllocated) - num(a.usedLeaves);
    if (balance <= 0) return 0;
    const cap = lt.maxCarryForwardDays === null ? balance : num(lt.maxCarryForwardDays);
    return Math.min(balance, cap);
  }

  /** Monthly earned-leave accrual. Idempotent per employee/type/month via the ledger. */
  async accrueEarnedLeaves(asOf: Date = todayIST(), companyId?: string) {
    const monthStart = utcDate(asOf.getUTCFullYear(), asOf.getUTCMonth() + 1, 1);
    const startMonths = new Map<string, number>();
    const yearOf = async (cid: string) => {
      if (!startMonths.has(cid)) startMonths.set(cid, await this.startMonthOf(cid));
      return leaveYearOf(startMonths.get(cid)!, asOf);
    };
    const emps = await this.prisma.employee.findMany({ where: { status: 'ACTIVE', ...(companyId ? { companyId } : {}), dateOfJoining: { lte: asOf } } });
    let credited = 0;
    for (const emp of emps) {
      const policy = await this.currentPolicy(this.prisma, emp.id, asOf);
      if (!policy) continue;
      for (const d of policy.details.filter((x) => x.leaveType.isEarnedLeave)) {
        // joiners after the 15th earn from next month
        if (emp.dateOfJoining >= monthStart && emp.dateOfJoining.getUTCDate() > 15) continue;
        const already = await this.prisma.leaveLedgerEntry.findFirst({ where: { employeeId: emp.id, leaveTypeId: d.leaveTypeId, transactionType: 'ACCRUAL', fromDate: monthStart } });
        if (already) continue;
        await this.allocateForEmployee(emp.id, await yearOf(emp.companyId));
        // a fresh allocation books the elapsed months itself, this one included: do not credit it twice
        if (await this.prisma.leaveLedgerEntry.findFirst({ where: { employeeId: emp.id, leaveTypeId: d.leaveTypeId, transactionType: 'ACCRUAL', fromDate: monthStart } })) continue;
        const alloc = await this.prisma.leaveAllocation.findFirst({ where: { employeeId: emp.id, leaveTypeId: d.leaveTypeId, fromDate: { lte: monthStart }, toDate: { gte: monthStart } } });
        if (!alloc) continue;
        let credit = round2(num(d.annualAllocation) / 12);
        const cap = d.leaveType.maxDaysAllowed === null ? Infinity : num(d.leaveType.maxDaysAllowed);
        credit = Math.max(0, Math.min(credit, cap - num(alloc.totalLeavesAllocated) + num(alloc.usedLeaves)));
        await this.prisma.$transaction([
          this.prisma.leaveAllocation.update({ where: { id: alloc.id }, data: { newLeavesAllocated: { increment: credit }, totalLeavesAllocated: { increment: credit } } }),
          this.prisma.leaveLedgerEntry.create({ data: { employeeId: emp.id, leaveTypeId: d.leaveTypeId, transactionType: 'ACCRUAL', leaves: credit, fromDate: monthStart, toDate: addDays(utcDate(asOf.getUTCFullYear(), asOf.getUTCMonth() + 2, 1), -1) } }),
        ]);
        credited++;
      }
    }
    this.logger.log(`Earned leave accrual for ${monthStart.toISOString().slice(0, 7)}: ${credited} credits`);
    return { credited };
  }

  async rolloverYear(year: number, companyId?: string) {
    const emps = await this.prisma.employee.findMany({ where: { status: 'ACTIVE', ...(companyId ? { companyId } : {}) }, select: { id: true } });
    for (const e of emps) await this.allocateForEmployee(e.id, year);
    return { employees: emps.length, year };
  }

  // ---- scheduled ----
  @Cron('30 0 1 * *', { timeZone: 'Asia/Kolkata' })
  async monthlyAccrualTick() {
    if (inProcessJobs()) await this.monthlyAccrualJob().catch((e) => this.logger.error(`accrual failed: ${errorMessage(e)}`));
  }

  /**
   * Scheduled jobs return whether this instance ran them and let errors reach the caller (timer or HTTP trigger).
   * Leave years start on the 1st of a month, so the monthly job first opens each company's current year (idempotent:
   * a missed 1st is caught up by the next run), then credits earned leave.
   */
  monthlyAccrualJob(): Promise<boolean> {
    return runExclusive(this.prisma, 'leave-monthly-accrual', async () => {
      await this.openCurrentYears();
      await this.accrueEarnedLeaves();
    });
  }

  /** Makes sure every company's current leave year (by its own start month) has allocations. */
  async openCurrentYears(today = todayIST()) {
    const companies = await this.prisma.company.findMany({ select: { id: true, leaveYearStartMonth: true } });
    for (const c of companies) await this.rolloverYear(leaveYearOf(c.leaveYearStartMonth ?? 1, today), c.id);
    return { companies: companies.length };
  }

  @Cron('15 0 1 1 *', { timeZone: 'Asia/Kolkata' })
  async yearlyRolloverTick() {
    if (inProcessJobs()) await this.yearlyRolloverJob().catch((e) => this.logger.error(`rollover failed: ${errorMessage(e)}`));
  }

  yearlyRolloverJob(): Promise<boolean> {
    return runExclusive(this.prisma, 'leave-yearly-rollover', () => this.openCurrentYears());
  }

  /**
   * Sets an employee's balance for a leave type in `year` to `balance` days (a migration's opening balance): the
   * year's allocation is created or changed so that allocated minus used equals the balance, and the change is
   * written to the ledger as OPENING_BALANCE. Safe to repeat:
   * - the same balance again changes nothing;
   * - once anything else has happened to the balance since it was set (a monthly accrual, leave taken, a new
   *   leave year), it is left alone, so re-running an old export never undoes real activity. HR adjusts by hand.
   */
  async setOpeningBalance(companyId: string, employeeId: string, leaveTypeId: string, balance: number, year: number): Promise<{ status: 'created' | 'updated' | 'unchanged' | 'skipped'; reason?: string }> {
    const lt = await this.prisma.leaveType.findFirstOrThrow({ where: { id: leaveTypeId, companyId } });
    const { from, to } = this.yearBounds(year, await this.startMonthOf(companyId));
    // the allocations covering this leave year's first day (a stretched one counts)
    const allocs = await this.prisma.leaveAllocation.findMany({ where: { employeeId, leaveTypeId: lt.id, fromDate: { lte: from }, toDate: { gte: from } }, orderBy: { createdAt: 'asc' } });
    const available = round2(allocs.reduce((n, a) => n + num(a.totalLeavesAllocated) - num(a.usedLeaves), 0));
    if (available === round2(balance)) return { status: 'unchanged' };
    const opening = await this.prisma.leaveLedgerEntry.findFirst({ where: { employeeId, leaveTypeId: lt.id, transactionType: 'OPENING_BALANCE' }, orderBy: { createdAt: 'desc' } });
    if (opening) {
      if (opening.fromDate && opening.fromDate.getTime() !== from.getTime()) return { status: 'skipped', reason: `${lt.name}: the opening balance was set for ${opening.fromDate.getUTCFullYear()}; adjust ${year} by hand` };
      const since = await this.prisma.leaveLedgerEntry.count({ where: { employeeId, leaveTypeId: lt.id, transactionType: { not: 'OPENING_BALANCE' }, createdAt: { gt: opening.createdAt } } });
      if (since) return { status: 'skipped', reason: `${lt.name}: the balance has changed since the opening balance was set (accrual or leave); adjust it by hand` };
    }
    if (allocs.some((a) => num(a.usedLeaves) > 0)) return { status: 'skipped', reason: `${lt.name}: leave already taken in JantaHR this year; adjust the balance by hand` };
    if (allocs.length > 1) return { status: 'skipped', reason: `${lt.name}: more than one allocation this year; adjust the balance by hand` };
    const delta = round2(balance - available);
    return this.prisma.$transaction(async (tx) => {
      if (allocs[0]) {
        await tx.leaveAllocation.update({ where: { id: allocs[0].id }, data: { newLeavesAllocated: balance, carryForwardedLeaves: 0, totalLeavesAllocated: balance } });
      } else {
        await tx.leaveAllocation.create({ data: { employeeId, leaveTypeId: lt.id, companyId, fromDate: from, toDate: to, newLeavesAllocated: balance, totalLeavesAllocated: balance } });
      }
      await tx.leaveLedgerEntry.create({ data: { employeeId, leaveTypeId: lt.id, transactionType: 'OPENING_BALANCE', leaves: delta, fromDate: from, toDate: to } });
      return { status: allocs[0] ? ('updated' as const) : ('created' as const) };
    });
  }

  /** Manual/one-off credit (e.g. comp-off, HR adjustment). */
  async manualAllocate(companyId: string, employeeId: string, leaveTypeId: string, days: number, fromDate: Date, toDate: Date, reason?: string) {
    const lt = await this.prisma.leaveType.findFirstOrThrow({ where: { id: leaveTypeId, companyId } });
    return this.prisma.$transaction(async (tx) => {
      const a = await tx.leaveAllocation.create({
        data: { employeeId, leaveTypeId: lt.id, companyId, fromDate, toDate, newLeavesAllocated: days, totalLeavesAllocated: days },
      });
      await tx.leaveLedgerEntry.create({ data: { employeeId, leaveTypeId: lt.id, transactionType: reason ? `ADJUSTMENT` : 'ALLOCATION', leaves: days, fromDate, toDate } });
      return a;
    });
  }
}
