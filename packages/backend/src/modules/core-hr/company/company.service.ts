import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Transform, Type, TransformFnParams } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { PrismaService } from '../../../prisma/prisma.service';
import { StorageService } from '../../../common/storage/storage.service';
import { logoKind, logoProblem } from '../../../common/pdf/layout';
import { EntitlementsService } from '../../billing/entitlements.service';
import { FEATURES, PLANS, FeatureKey } from '../../billing/plans';
import { MANDATORY_MODULES, MODULE_DEPENDENTS, TOGGLEABLE_MODULES, effectiveDisabled, validateDisabled } from '../../billing/modules';
import { addDays, isoDate, todayIST } from '../../../common/utils/dates';
import { canHidePayslipCredit } from '../../payroll/reports/payslip-credit';
import { LEAVE_YEAR_LABEL, LEAVE_YEAR_STARTS, LeaveYearStart, nextLeaveYearStart } from '../../leave/leave-year';

const upper = ({ value }: TransformFnParams) => (typeof value === 'string' ? value.trim().toUpperCase() : value);

export class UpdateModulesDto {
  /** Modules to switch off; everything else switchable is on. */
  @IsArray() @ArrayMaxSize(32) @IsString({ each: true }) disabled!: string[];
}

export class UpdateCompanyDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() legalName?: string;
  @IsOptional() @IsString() registrationNumber?: string;
  @IsOptional() @Transform(upper) @Matches(/^[A-Z]{5}[0-9]{4}[A-Z]$/, { message: 'PAN is invalid' }) pan?: string;
  @IsOptional() @Transform(upper) @Matches(/^[A-Z]{4}[0-9]{5}[A-Z]$/, { message: 'TAN is invalid' }) tan?: string;
  @IsOptional() @IsString() pfNumber?: string;
  @IsOptional() @IsString() esiNumber?: string;
  @IsOptional() @IsString() ptRegistration?: string;
  @IsOptional() @IsString() gstin?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() state?: string;
  @IsOptional() @IsString() pincode?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() email?: string;
  @IsOptional() @IsString() website?: string;
  @IsOptional() @IsBoolean() pfEnabled?: boolean;
  @IsOptional() @IsBoolean() labourCodeWages?: boolean;
  @IsOptional() @IsBoolean() esiEnabled?: boolean;
  @IsOptional() @IsBoolean() ptEnabled?: boolean;
  @IsOptional() @IsBoolean() lwfEnabled?: boolean;
  @IsOptional() @IsBoolean() isMetroCity?: boolean;
  /** Paid plans only: leave the "Made with JantaHR" line off payslip PDFs. */
  @IsOptional() @IsBoolean() hidePayslipCredit?: boolean;
  @IsOptional() @IsArray() @ArrayMaxSize(6) @Type(() => Number) @IsInt({ each: true }) @Min(0, { each: true }) @Max(6, { each: true }) weeklyOffDays?: number[];
}

export class CompanyLogoDto {
  /** `data:image/png;base64,...` or `data:image/jpeg;base64,...`. Base64 of the 512 KB limit is about 700,000 characters. */
  @IsString() @MaxLength(720_000) dataUrl!: string;
}

/** Largest logo accepted: plenty for a sharp print header, small enough to load into every PDF. */
export const MAX_LOGO_BYTES = 512 * 1024;

export { logoKind } from '../../../common/pdf/layout';

export class LeaveYearDto {
  @Type(() => Number) @IsInt() @IsIn(LEAVE_YEAR_STARTS as unknown as number[], { message: 'The leave year starts in January (1) or April (4)' }) startMonth!: number;
}

export const PAYSLIP_CREDIT_PAID_ONLY = 'Paid plans can take the JantaHR line off payslips. Choose a plan under Billing to turn it off.';

@Injectable()
export class CompanyService {
  constructor(private prisma: PrismaService, private storage: StorageService, private entitlements: EntitlementsService) {}

  /** Sets the logo printed on payslips, tax statements and letters, replacing any earlier one. */
  async setLogo(companyId: string, dataUrl: string) {
    const m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!m) throw new BadRequestException('Upload the logo as a PNG or JPEG image');
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > MAX_LOGO_BYTES) throw new BadRequestException('The logo must be 512 KB or smaller');
    const kind = logoKind(buf);
    if (!kind || kind !== m[1]) throw new BadRequestException('That file is not a PNG or JPEG image');
    const problem = logoProblem(buf);
    if (problem) throw new BadRequestException(problem);
    const old = (await this.get(companyId)).logo;
    const key = await this.storage.saveDataUrl(`company-logos/${companyId}`, `data:image/${kind};base64,${m[2]}`);
    await this.prisma.company.update({ where: { id: companyId }, data: { logo: key } });
    if (old && old !== key) await this.storage.remove(old);
    return { logo: key };
  }

  async removeLogo(companyId: string) {
    const old = (await this.get(companyId)).logo;
    await this.prisma.company.update({ where: { id: companyId }, data: { logo: null } });
    await this.storage.remove(old);
    return { logo: null };
  }

  /** The stored key of the company's logo, for streaming it to signed-in members of that company. */
  async logoKey(companyId: string) {
    const key = (await this.get(companyId)).logo;
    if (!key) throw new NotFoundException('No logo uploaded');
    return key;
  }

  /**
   * Settings > Modules: every switchable module with its state. `inPlan` says whether the company's plan includes it,
   * so the page can show plan-locked modules apart from switched-off ones.
   */
  async modules(companyId: string) {
    const [company, e] = await Promise.all([
      this.prisma.company.findUnique({ where: { id: companyId }, select: { disabledModules: true } }),
      this.entitlements.for(companyId),
    ]);
    if (!company) throw new NotFoundException('Company not found');
    const stored = new Set(company.disabledModules);
    const off = effectiveDisabled(company.disabledModules);
    // what the current plan includes, whatever is switched off (self-hosted has everything)
    const inPlan = (k: FeatureKey) => e.plan === 'SELF_HOSTED' || PLANS[e.plan].features.includes(k);
    const requiredBy = (k: FeatureKey) => (Object.keys(MODULE_DEPENDENTS) as FeatureKey[]).filter((p) => MODULE_DEPENDENTS[p]!.includes(k));
    return {
      mandatory: MANDATORY_MODULES.map((key) => ({ key, label: FEATURES[key] })),
      modules: TOGGLEABLE_MODULES.map((key) => ({
        key, label: FEATURES[key], enabled: !off.includes(key), switchedOff: stored.has(key), inPlan: inPlan(key),
        dependsOn: requiredBy(key), dependents: MODULE_DEPENDENTS[key] ?? [],
      })),
    };
  }

  /** Super Admin only (controller). Stores the list as given; dependents are applied when it is read. Never deletes data. */
  async setModules(companyId: string, disabled: string[]) {
    const v = validateDisabled(disabled);
    if ('error' in v) throw new BadRequestException(v.error);
    await this.prisma.company.update({ where: { id: companyId }, data: { disabledModules: v.value } });
    this.entitlements.invalidate(companyId);
    return this.modules(companyId);
  }

  async get(companyId: string) {
    const c = await this.prisma.company.findUnique({ where: { id: companyId } });
    if (!c) throw new NotFoundException('Company not found');
    return c;
  }

  /**
   * First-run checklist: each step is derived from what the company has actually set up, so it ticks itself off
   * and never asks an established company to redo anything.
   */
  async setupStatus(companyId: string) {
    const c = await this.get(companyId);
    const year = new Date().getUTCFullYear();
    const [departments, holidayLists, employees, salaries, payrollRuns] = await Promise.all([
      this.prisma.department.count({ where: { companyId } }),
      this.prisma.holidayList.count({ where: { companyId, year: { gte: year } } }),
      this.prisma.employee.count({ where: { companyId } }),
      this.prisma.salaryStructureAssignment.count({ where: { companyId } }),
      this.prisma.payrollEntry.count({ where: { companyId } }),
    ]);
    const steps = [
      { key: 'company', done: !!(c.pan && c.tan && c.address) },
      { key: 'org', done: departments > 0 },
      { key: 'holidays', done: holidayLists > 0 },
      { key: 'employees', done: employees > 1 },
      { key: 'salary', done: salaries > 0 },
      { key: 'payroll', done: payrollRuns > 0 },
    ];
    return { steps, done: steps.filter((s) => s.done).length, total: steps.length, complete: steps.every((s) => s.done), companyCreatedAt: c.createdAt };
  }

  async update(companyId: string, dto: UpdateCompanyDto) {
    // switching the payslip line off is a paid-plan option; an earlier choice is kept (and ignored) after a downgrade
    if (dto.hidePayslipCredit === true) {
      const [c, e] = await Promise.all([this.get(companyId), this.entitlements.for(companyId)]);
      if (!c.hidePayslipCredit && !canHidePayslipCredit(e)) throw new BadRequestException(PAYSLIP_CREDIT_PAID_ONLY);
    }
    return this.prisma.company.update({ where: { id: companyId }, data: dto });
  }

  // ---- leave year ----------------------------------------------------------------------------------------------

  /**
   * What switching the leave year to `startMonth` would do, without doing it. The current year is stretched rather
   * than cut short: every allocation running today keeps going until the day before the new pattern's first year
   * starts (switching Jan-Dec to Apr-Mar in December 2026 makes 2026 run to 31 Mar 2027), so nothing lapses or is
   * granted again in between. Allocations already made for that gap (leave applied across the old year end) are
   * folded in; if leave was already taken from them, the switch is refused until that leave is cancelled.
   */
  async leaveYearPreview(companyId: string, startMonth: number, today = todayIST()) {
    if (!(LEAVE_YEAR_STARTS as readonly number[]).includes(startMonth)) throw new BadRequestException('The leave year starts in January or April');
    const company = await this.get(companyId);
    const current = company.leaveYearStartMonth ?? 1;
    const running = await this.prisma.leaveAllocation.findMany({ where: { companyId, fromDate: { lte: today }, toDate: { gte: today } }, select: { id: true, employeeId: true, toDate: true } });
    const base = { current: LEAVE_YEAR_LABEL[current as LeaveYearStart] ?? `month ${current}`, next: LEAVE_YEAR_LABEL[startMonth as LeaveYearStart] };
    if (startMonth === current) return { ...base, changes: false as const, message: 'The leave year is already set this way.' };
    if (!running.length) return { ...base, changes: true as const, stretchTo: null, allocations: 0, employees: 0, blocked: null, message: `No leave balances are running yet: the leave year will simply start in ${startMonth === 4 ? 'April' : 'January'}.` };
    const yearEnd = running.reduce((m, a) => (a.toDate > m ? a.toDate : m), running[0].toDate);
    const firstNew = nextLeaveYearStart(startMonth, addDays(yearEnd, 1));
    const stretchTo = addDays(firstNew, -1);
    const gap = await this.prisma.leaveAllocation.findMany({ where: { companyId, fromDate: { gt: today, lte: stretchTo } }, select: { id: true, usedLeaves: true } });
    const used = gap.filter((a) => Number(a.usedLeaves) > 0).length;
    return {
      ...base, changes: true as const, stretchTo: isoDate(stretchTo), firstNewYear: isoDate(firstNew),
      allocations: running.length, employees: new Set(running.map((a) => a.employeeId)).size, earlyAllocations: gap.length,
      blocked: used ? `${used} balance(s) for the months after ${isoDate(yearEnd)} already have leave taken from them (leave applied across the year end). Cancel that leave, switch, then apply again.` : null,
      message: `Current balances keep running until ${isoDate(stretchTo)} instead of ${isoDate(yearEnd)}: nothing lapses or is granted again on ${isoDate(addDays(yearEnd, 1))}, and earned leave keeps accruing every month. From ${isoDate(firstNew)} each leave year runs ${LEAVE_YEAR_LABEL[startMonth as LeaveYearStart].toLowerCase()}, with carry-forward from the stretched year.`,
    };
  }

  /** Switches the leave year (Super Admin). See leaveYearPreview for exactly what happens to running balances. */
  async setLeaveYear(companyId: string, actorUserId: string, startMonth: number, today = todayIST()) {
    const p = await this.leaveYearPreview(companyId, startMonth, today);
    if (!p.changes) return p;
    if (p.blocked) throw new BadRequestException(p.blocked);
    await this.prisma.$transaction(async (tx) => {
      if (p.stretchTo) {
        const stretchTo = new Date(`${p.stretchTo}T00:00:00Z`);
        // early allocations for the gap are empty (checked above): drop them with their grant and carry entries
        const gap = await tx.leaveAllocation.findMany({ where: { companyId, fromDate: { gt: today, lte: stretchTo } } });
        for (const a of gap) {
          await tx.leaveLedgerEntry.deleteMany({ where: { employeeId: a.employeeId, leaveTypeId: a.leaveTypeId, transactionType: { in: ['ALLOCATION', 'CARRY_FORWARD'] }, fromDate: a.fromDate } });
          await tx.leaveAllocation.delete({ where: { id: a.id } });
        }
        await tx.leaveAllocation.updateMany({ where: { companyId, fromDate: { lte: today }, toDate: { gte: today } }, data: { toDate: stretchTo } });
      }
      await tx.company.update({ where: { id: companyId }, data: { leaveYearStartMonth: startMonth } });
      await tx.auditLog.create({ data: { userId: actorUserId, entityType: 'company', entityId: companyId, action: 'LEAVE_YEAR', changes: JSON.stringify({ to: startMonth, stretchTo: p.stretchTo, allocations: p.allocations }) } });
    });
    return { ...p, done: true };
  }

}
