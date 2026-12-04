import { Injectable } from '@nestjs/common';
import { num, round2 } from '../../common/utils/money';
import { addDays, todayIST, toDateOnly } from '../../common/utils/dates';
import { PrismaService } from '../../prisma/prisma.service';

import { Prisma } from '@prisma/client';
export interface LeaveBalanceRow {
  leaveTypeId: string; leaveType: string; allocated: number; carryForwarded: number; used: number; pending: number; available: number;
  isLWP: boolean; isEncashable: boolean; isPaid: boolean;
}

@Injectable()
export class LeaveBalanceService {
  constructor(private prisma: PrismaService) {}

  /** Allocations valid on the given date, net of approved usage and pending (OPEN) applications. */
  async getBalances(employeeId: string, asOf: Date = todayIST()): Promise<LeaveBalanceRow[]> {
    const date = toDateOnly(asOf);
    const [allocs, open, types] = await Promise.all([
      this.prisma.leaveAllocation.findMany({ where: { employeeId, fromDate: { lte: date }, toDate: { gte: date } } }),
      this.prisma.leaveApplication.findMany({ where: { employeeId, status: 'OPEN' } }),
      this.prisma.leaveType.findMany({ where: { leaveAllocations: { some: { employeeId } }, removedAt: null } }),
    ]);
    const typeMap = new Map(types.map((t) => [t.id, t]));
    const rows = new Map<string, LeaveBalanceRow>();
    for (const a of allocs) {
      const t = typeMap.get(a.leaveTypeId);
      if (!t) continue;
      const r = rows.get(a.leaveTypeId) || {
        leaveTypeId: t.id, leaveType: t.name, allocated: 0, carryForwarded: 0, used: 0, pending: 0, available: 0, isLWP: t.isLWP, isEncashable: t.isEncashable, isPaid: t.isPaid,
      };
      r.allocated += num(a.totalLeavesAllocated);
      r.carryForwarded += num(a.carryForwardedLeaves);
      r.used += num(a.usedLeaves);
      rows.set(a.leaveTypeId, r);
    }
    for (const o of open) {
      const r = rows.get(o.leaveTypeId);
      if (r) r.pending += num(o.totalLeaveDays);
    }
    return [...rows.values()]
      .map((r) => ({ ...r, allocated: round2(r.allocated), used: round2(r.used), pending: round2(r.pending), available: round2(r.allocated - r.used - r.pending) }))
      .sort((a, b) => a.leaveType.localeCompare(b.leaveType));
  }

  async getAvailable(employeeId: string, leaveTypeId: string, asOf: Date): Promise<number> {
    return (await this.getBalances(employeeId, asOf)).find((b) => b.leaveTypeId === leaveTypeId)?.available ?? 0;
  }

  /** Deduct days from allocations covering `onDate`, earliest-expiring first. */
  async consume(tx: Prisma.TransactionClient, employeeId: string, leaveTypeId: string, days: number, onDate: Date, allowNegative: boolean) {
    const allocs = await tx.leaveAllocation.findMany({ where: { employeeId, leaveTypeId, fromDate: { lte: onDate }, toDate: { gte: onDate } }, orderBy: { toDate: 'asc' } });
    let remaining = days;
    for (const a of allocs) {
      const free = num(a.totalLeavesAllocated) - num(a.usedLeaves);
      const take = Math.min(remaining, Math.max(0, free));
      if (take > 0) {
        await tx.leaveAllocation.update({ where: { id: a.id }, data: { usedLeaves: { increment: take } } });
        remaining = round2(remaining - take);
      }
      if (remaining <= 0) break;
    }
    if (remaining > 0) {
      if (!allowNegative) throw new Error('Insufficient leave balance');
      const target = allocs[0];
      if (target) await tx.leaveAllocation.update({ where: { id: target.id }, data: { usedLeaves: { increment: remaining } } });
    }
    await tx.leaveLedgerEntry.create({ data: { employeeId, leaveTypeId, transactionType: 'LEAVE', leaves: -days, fromDate: onDate } });
    await this.resyncCarryForward(tx, employeeId, leaveTypeId, onDate);
  }

  async refund(tx: Prisma.TransactionClient, employeeId: string, leaveTypeId: string, days: number, onDate: Date) {
    const allocs = await tx.leaveAllocation.findMany({ where: { employeeId, leaveTypeId, fromDate: { lte: onDate }, toDate: { gte: onDate }, usedLeaves: { gt: 0 } }, orderBy: { toDate: 'desc' } });
    let remaining = days;
    for (const a of allocs) {
      const give = Math.min(remaining, num(a.usedLeaves));
      await tx.leaveAllocation.update({ where: { id: a.id }, data: { usedLeaves: { decrement: give } } });
      remaining = round2(remaining - give);
      if (remaining <= 0) break;
    }
    await tx.leaveLedgerEntry.create({ data: { employeeId, leaveTypeId, transactionType: 'LEAVE_CANCELLED', leaves: days, fromDate: onDate } });
    await this.resyncCarryForward(tx, employeeId, leaveTypeId, onDate);
  }

  /**
   * Usage in a leave year changes what carries into the next one. Next year's allocation is created at the yearly rollover
   * (1 January) or when a new joiner or policy is set up, so a December
   * leave approved, cancelled or encashed after that would leave the carried days wrong: recompute them from scratch here, in the
   * same transaction, and record the difference in the ledger. Days already taken next year are kept even if the balance goes negative.
   */
  async resyncCarryForward(tx: Prisma.TransactionClient, employeeId: string, leaveTypeId: string, onDate: Date) {
    const lt = await tx.leaveType.findUnique({ where: { id: leaveTypeId } });
    if (!lt?.isCarryForward) return;
    // by the dates allocations cover, whatever the company's leave year: the one holding this leave, and the one after it
    const cur = await tx.leaveAllocation.findFirst({ where: { employeeId, leaveTypeId, fromDate: { lte: onDate }, toDate: { gte: onDate } }, orderBy: { fromDate: 'desc' } });
    if (!cur) return; // nothing in JantaHR for this year to carry from: leave next year's figure as it was set
    const next = await tx.leaveAllocation.findFirst({ where: { employeeId, leaveTypeId, fromDate: addDays(cur.toDate, 1) } });
    if (!next) return;
    // an imported opening balance already includes whatever the old system carried: never add to it
    if (await tx.leaveLedgerEntry.findFirst({ where: { employeeId, leaveTypeId, transactionType: 'OPENING_BALANCE', fromDate: next.fromDate } })) return;
    const balance = num(cur.totalLeavesAllocated) - num(cur.usedLeaves);
    const cap = lt.maxCarryForwardDays === null ? Infinity : num(lt.maxCarryForwardDays);
    const carry = round2(Math.max(0, Math.min(balance, cap)));
    const delta = round2(carry - num(next.carryForwardedLeaves));
    if (delta === 0) return;
    await tx.leaveAllocation.update({ where: { id: next.id }, data: { carryForwardedLeaves: carry, totalLeavesAllocated: round2(num(next.totalLeavesAllocated) + delta) } });
    await tx.leaveLedgerEntry.create({ data: { employeeId, leaveTypeId, transactionType: 'CARRY_FORWARD', leaves: delta, fromDate: next.fromDate, toDate: next.toDate, isCarryForward: true } });
  }
}
