import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser } from '../../../common/types';
import { addDays, fiscalYearRange, fiscalYearStartYear, monthRange } from '../../../common/utils/dates';
import { num, round2 } from '../../../common/utils/money';
import { PrismaService } from '../../../prisma/prisma.service';
import { PayrollService } from './payroll.service';
import { AppliedPostings, SLIP_INCLUDE, SlipPostings, StoredPostings } from './payroll.types';

/** What approve and reopen need from each slip: its recovery and reimbursement lines and whose slip it is. */
const POSTING_INCLUDE = {
  earnings: { include: { salaryComponent: { select: { abbr: true } } } },
  deductions: { include: { salaryComponent: { select: { abbr: true } } } },
  employee: { select: { employeeCode: true } },
} satisfies Prisma.SalarySlipInclude;
type PostingSlip = Prisma.SalarySlipGetPayload<{ include: typeof POSTING_INCLUDE }>;

import { errorMessage } from '../../../common/utils/errors';
/** The monthly run: create → generate slips → approve (locks slips, notifies employees) → paid, with reopen and delete. */
@Injectable()
export class PayrollRunService {
  private readonly logger = new Logger(PayrollRunService.name);

  constructor(private prisma: PrismaService, private payroll: PayrollService) {}


  private async getRun(companyId: string, id: string) {
    const run = await this.prisma.payrollEntry.findFirst({ where: { id, companyId } });
    if (!run) throw new NotFoundException('Payroll run not found');
    return run;
  }

  async listRuns(companyId: string) {
    return this.prisma.payrollEntry.findMany({ where: { companyId }, orderBy: [{ year: 'desc' }, { month: 'desc' }] });
  }

  async getRunDetail(companyId: string, id: string) {
    const run = await this.getRun(companyId, id);
    const slips = await this.prisma.salarySlip.findMany({ where: { payrollEntryId: id }, include: SLIP_INCLUDE, orderBy: { employee: { employeeCode: 'asc' } } });
    return { ...run, slips: slips.map((s) => this.payroll.slipView(s)) };
  }

  async createRun(user: AuthUser, month: number, year: number, opts: { departmentId?: string; treatUnmarkedAsLop?: boolean }) {
    if (month < 1 || month > 12) throw new BadRequestException('Invalid month');
    // the run is filtered by this department: it must be this company's own
    if (opts.departmentId && !(await this.prisma.department.findFirst({ where: { id: opts.departmentId, companyId: user.companyId }, select: { id: true } }))) throw new BadRequestException('Department not found');
    const existing = await this.prisma.payrollEntry.findUnique({ where: { companyId_month_year: { companyId: user.companyId, month, year } } });
    if (existing) {
      if (existing.status === 'APPROVED' || existing.status === 'PAID') throw new BadRequestException(`Payroll for ${month}/${year} is already ${existing.status.toLowerCase()}`);
      return this.generate(user, existing.id, opts.treatUnmarkedAsLop);
    }
    const { start, end } = monthRange(year, month);
    const run = await this.prisma.payrollEntry.create({
      data: {
        companyId: user.companyId, month, year, startDate: start, endDate: end, payrollFrequency: 'MONTHLY', departmentId: opts.departmentId,
        payrollPeriodId: (await this.ensurePayrollPeriod(user.companyId, fiscalYearStartYear(start))).id, processedBy: user.userId, treatUnmarkedAsLop: !!opts.treatUnmarkedAsLop,
      },
    });
    return this.generate(user, run.id, opts.treatUnmarkedAsLop);
  }

  async ensurePayrollPeriod(companyId: string, fyStartYear: number) {
    const fy = fiscalYearRange(fyStartYear);
    const found = await this.prisma.payrollPeriod.findFirst({ where: { companyId, startDate: fy.start } });
    if (found) return found;
    return this.prisma.payrollPeriod.create({ data: { companyId, name: `FY ${fyStartYear}-${String(fyStartYear + 1).slice(2)}`, startDate: fy.start, endDate: fy.end } });
  }

  async generate(user: AuthUser, runId: string, treatUnmarkedAsLop?: boolean) {
    const run = await this.getRun(user.companyId, runId);
    if (run.status === 'APPROVED' || run.status === 'PAID') throw new BadRequestException('Approved payroll cannot be regenerated');
    const lopFlag = treatUnmarkedAsLop ?? run.treatUnmarkedAsLop;
    const emps = await this.prisma.employee.findMany({
      where: {
        companyId: user.companyId, dateOfJoining: { lte: run.endDate }, OR: [{ lastWorkingDate: null }, { lastWorkingDate: { gte: run.startDate } }],
        status: { in: ['ACTIVE', 'SUSPENDED', 'LEFT'] }, ...(run.departmentId ? { departmentId: run.departmentId } : {}),
      },
      select: { id: true, employeeCode: true, firstName: true, lastName: true, status: true, lastWorkingDate: true },
    });

    const skipped: { employeeId: string; employeeCode: string; name: string; reason: string }[] = [];
    let generated = 0;
    const slipped = new Set<string>();
    for (const e of emps) {
      if (e.status === 'LEFT' && !e.lastWorkingDate) continue;
      try {
        const res = await this.payroll.computeSlip(user.companyId, e.id, run.year, run.month, { treatUnmarkedAsLop: lopFlag });
        if (!res.ok) { skipped.push({ employeeId: e.id, employeeCode: e.employeeCode, name: `${e.firstName} ${e.lastName}`.trim(), reason: res.reason }); continue; }
        await this.payroll.persistSlip(res.slip, run.id);
        slipped.add(e.id);
        generated++;
      } catch (err) {
        this.logger.warn(`slip failed for ${e.employeeCode}: ${errorMessage(err)}`);
        skipped.push({ employeeId: e.id, employeeCode: e.employeeCode, name: `${e.firstName} ${e.lastName}`.trim(), reason: errorMessage(err) });
      }
    }
    // a regenerate must not keep slips of people who are now skipped or out of scope: they would be approved and paid
    await this.prisma.salarySlip.deleteMany({ where: { payrollEntryId: run.id, employeeId: { notIn: [...slipped] } } });
    const keepIds = (await this.prisma.salarySlip.findMany({ where: { payrollEntryId: run.id }, select: { id: true } })).map((s) => s.id);
    const totals = await this.prisma.salarySlip.aggregate({
      where: { payrollEntryId: run.id }, _sum: { grossPay: true, totalDeductions: true, netPay: true, pfEmployerEpf: true, pfEmployerEps: true, pfEdli: true, pfAdmin: true, esiEmployer: true, lwfEmployer: true }, _count: true,
    });
    const employer = (['pfEmployerEpf', 'pfEmployerEps', 'pfEdli', 'pfAdmin', 'esiEmployer', 'lwfEmployer'] as const).reduce((s, k) => s + num(totals._sum[k]), 0);
    await this.prisma.payrollEntry.update({
      where: { id: run.id },
      data: { status: 'GENERATED', employeeCount: keepIds.length, totalGross: num(totals._sum.grossPay), totalDeductions: num(totals._sum.totalDeductions), totalNet: num(totals._sum.netPay), totalEmployerContribution: employer, treatUnmarkedAsLop: !!lopFlag, processedBy: user.userId, processedAt: new Date() },
    });
    return { run: await this.getRun(user.companyId, run.id), generated, skipped };
  }

  async approve(user: AuthUser, runId: string) {
    const run = await this.getRun(user.companyId, runId);
    if (run.status !== 'GENERATED') throw new BadRequestException(`Only a generated payroll can be approved (current: ${run.status})`);
    const slips = await this.prisma.salarySlip.findMany({ where: { payrollEntryId: runId }, include: POSTING_INCLUDE });
    if (!slips.length) throw new BadRequestException('Payroll run has no salary slips');
    if (slips.some((s) => num(s.netPay) < 0)) throw new BadRequestException('Resolve negative net pay slips before approving');

    await this.prisma.$transaction(async (tx) => {
      await tx.salarySlip.updateMany({ where: { payrollEntryId: runId }, data: { status: 'APPROVED' } });
      await tx.payrollEntry.update({ where: { id: runId }, data: { status: 'APPROVED', approvedAt: run.approvedAt ?? new Date() } });
      for (const s of slips) {
        const stored = s.postings as unknown as StoredPostings | null;
        const postings: SlipPostings = stored ?? (await this.legacyPostings(tx, s));
        const changed = () => new BadRequestException(`Loans or expense claims of ${s.employee.employeeCode} changed after this payroll was generated. Generate the run again, then approve it.`);
        const applied: AppliedPostings = { loans: [], claimIds: [] };
        // recover exactly the instalments the slip deducted
        for (const p of postings.loans) {
          const l = await tx.employeeLoan.findUnique({ where: { id: p.id } });
          if (!l || l.status !== 'ACTIVE' || num(l.outstanding) + 0.005 < p.amount) throw changed();
          applied.loans.push({ id: l.id, amount: p.amount, prevOutstanding: num(l.outstanding), prevPaidInstallments: l.paidInstallments, prevStatus: l.status });
          const outstanding = round2(num(l.outstanding) - p.amount);
          const paid = l.paidInstallments + 1;
          await tx.employeeLoan.update({ where: { id: l.id }, data: { outstanding, paidInstallments: paid, status: outstanding <= 0 || paid >= l.totalInstallments ? 'CLOSED' : 'ACTIVE' } });
        }
        // reimburse exactly the claims the slip pays; one already paid by another run means the slip would pay it twice
        if (postings.claimIds.length) {
          const marked = await tx.expenseClaim.updateMany({ where: { id: { in: postings.claimIds }, status: 'APPROVED' }, data: { status: 'REIMBURSED', reimbursedAt: new Date() } });
          if (marked.count !== postings.claimIds.length) throw changed();
          applied.claimIds.push(...postings.claimIds);
        }
        await tx.salarySlip.update({ where: { id: s.id }, data: { postings: { ...postings, applied } as unknown as Prisma.InputJsonValue } });
      }
    });
    const users = await this.prisma.employee.findMany({ where: { id: { in: slips.map((s) => s.employeeId) } }, select: { userId: true } });
    await this.prisma.notification.createMany({
      data: users.map((u) => ({ userId: u.userId, title: 'Payslip available', message: `Your payslip for ${String(run.month).padStart(2, '0')}/${run.year} is ready`, type: 'PAYROLL', link: '/me/payslips' })),
    });
    return this.getRun(user.companyId, runId);
  }

  async markPaid(user: AuthUser, runId: string) {
    const run = await this.getRun(user.companyId, runId);
    if (run.status !== 'APPROVED') throw new BadRequestException('Only an approved payroll can be marked as paid');
    await this.prisma.$transaction([
      this.prisma.salarySlip.updateMany({ where: { payrollEntryId: runId }, data: { status: 'PAID', paidAt: new Date() } }),
      this.prisma.payrollEntry.update({ where: { id: runId }, data: { status: 'PAID' } }),
    ]);
    return this.getRun(user.companyId, runId);
  }

  /** Reverse an approved (not yet paid) run so figures can be corrected: undoes exactly what approval changed. */
  async reopen(user: AuthUser, runId: string) {
    const run = await this.getRun(user.companyId, runId);
    if (run.status !== 'APPROVED') throw new BadRequestException('Only an approved (unpaid) payroll can be reopened');
    const slips = await this.prisma.salarySlip.findMany({ where: { payrollEntryId: runId }, include: POSTING_INCLUDE });
    await this.prisma.$transaction(async (tx) => {
      for (const s of slips) {
        const stored = s.postings as unknown as StoredPostings | null;
        const applied = stored?.applied ?? (await this.legacyApplied(tx, run, s));
        for (const a of applied.loans) {
          const l = await tx.employeeLoan.findUnique({ where: { id: a.id } });
          if (!l) continue;
          const untouched = l.paidInstallments === a.prevPaidInstallments + 1 && Math.abs(num(l.outstanding) - round2(a.prevOutstanding - a.amount)) < 0.005;
          const data = untouched
            ? { outstanding: a.prevOutstanding, paidInstallments: a.prevPaidInstallments, status: a.prevStatus }
            // changed by hand since approval (closed or cancelled): put the instalment back, keep a cancellation
            : { outstanding: round2(Math.min(num(l.principal), num(l.outstanding) + a.amount)), paidInstallments: Math.max(0, l.paidInstallments - 1), status: l.status === 'CANCELLED' ? ('CANCELLED' as const) : ('ACTIVE' as const) };
          await tx.employeeLoan.update({ where: { id: l.id }, data });
        }
        if (applied.claimIds.length) await tx.expenseClaim.updateMany({ where: { id: { in: applied.claimIds }, status: 'REIMBURSED' }, data: { status: 'APPROVED', reimbursedAt: null } });
        const keep: SlipPostings | null = stored ? { loans: stored.loans, claimIds: stored.claimIds } : null;
        await tx.salarySlip.update({ where: { id: s.id }, data: { postings: keep ? (keep as unknown as Prisma.InputJsonValue) : Prisma.DbNull } });
      }
      await tx.salarySlip.updateMany({ where: { payrollEntryId: runId }, data: { status: 'GENERATED' } });
      // a run approved before approvedAt existed gets it now, so this reopen can't lead to a delete
      await tx.payrollEntry.update({ where: { id: runId }, data: { status: 'GENERATED', approvedAt: run.approvedAt ?? new Date() } });
    });
    return this.getRun(user.companyId, runId);
  }

  /**
   * Slips generated before postings were recorded: what the slip settles, worked out the way approval used to,
   * but only when the slip actually has a loan recovery or reimbursement line.
   */
  private async legacyPostings(tx: Prisma.TransactionClient, s: PostingSlip): Promise<SlipPostings> {
    const loans: SlipPostings['loans'] = [];
    if (num(s.loanDeduction) > 0 && s.deductions.some((d) => d.salaryComponent.abbr === 'LOAN')) {
      const active = await tx.employeeLoan.findMany({ where: { employeeId: s.employeeId, status: 'ACTIVE', startDate: { lte: s.endDate } } });
      for (const l of active) {
        const amount = round2(Math.min(num(l.emi), num(l.outstanding)));
        if (amount > 0) loans.push({ id: l.id, amount });
      }
    }
    let claimIds: string[] = [];
    if (s.earnings.some((e) => e.salaryComponent.abbr === 'REIMB')) {
      const claims = await tx.expenseClaim.findMany({ where: { employeeId: s.employeeId, status: 'APPROVED', updatedAt: { lte: s.updatedAt } }, select: { id: true } });
      claimIds = claims.map((c) => c.id);
    }
    return { loans, claimIds };
  }

  /**
   * Runs approved before approval recorded its changes: find them by time. Approval updated the run, its loans and its claims in
   * one transaction, so only records changed within minutes of the run's approval are reversed, and only on slips that recovered
   * a loan or paid a reimbursement. Loans already closed for other reasons, and older claims, are left alone.
   */
  private async legacyApplied(tx: Prisma.TransactionClient, run: { updatedAt: Date }, s: PostingSlip): Promise<AppliedPostings> {
    const window = { gte: new Date(run.updatedAt.getTime() - 60_000), lte: new Date(run.updatedAt.getTime() + 15 * 60_000) };
    const loans: AppliedPostings['loans'] = [];
    if (num(s.loanDeduction) > 0 && s.deductions.some((d) => d.salaryComponent.abbr === 'LOAN')) {
      const touched = await tx.employeeLoan.findMany({ where: { employeeId: s.employeeId, status: { in: ['ACTIVE', 'CLOSED'] }, paidInstallments: { gt: 0 }, startDate: { lte: s.endDate }, updatedAt: window } });
      let left = num(s.loanDeduction); // the slip's recovery caps what goes back, which covers a short final instalment
      for (const l of touched) {
        const amount = round2(Math.min(num(l.emi), num(l.principal) - num(l.outstanding), left));
        left = round2(left - Math.max(0, amount));
        if (amount > 0) loans.push({ id: l.id, amount, prevOutstanding: round2(num(l.outstanding) + amount), prevPaidInstallments: l.paidInstallments - 1, prevStatus: 'ACTIVE' });
      }
    }
    let claimIds: string[] = [];
    if (s.earnings.some((e) => e.salaryComponent.abbr === 'REIMB')) {
      const claims = await tx.expenseClaim.findMany({ where: { employeeId: s.employeeId, status: 'REIMBURSED', reimbursedAt: window }, select: { id: true } });
      claimIds = claims.map((c) => c.id);
    }
    return { loans, claimIds };
  }

  async deleteRun(user: AuthUser, runId: string) {
    const run = await this.getRun(user.companyId, runId);
    if (run.status === 'APPROVED' || run.status === 'PAID') throw new BadRequestException('Approved payroll cannot be deleted');
    // reopened after approval: employees were notified and saw these payslips, so it can be corrected and approved again, never deleted
    if (run.approvedAt) throw new BadRequestException('This run was approved once and its payslips were published. Correct it and approve it again; it cannot be deleted.');
    await this.prisma.$transaction([
      this.prisma.salarySlip.deleteMany({ where: { payrollEntryId: runId } }),
      this.prisma.payrollEntry.delete({ where: { id: runId } }),
    ]);
    return { ok: true };
  }
}
