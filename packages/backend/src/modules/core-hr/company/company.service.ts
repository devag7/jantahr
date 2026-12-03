import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Transform, Type, TransformFnParams } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsInt, IsOptional, IsString, Matches, Max, Min } from 'class-validator';
import { PrismaService } from '../../../prisma/prisma.service';
import { EntitlementsService } from '../../billing/entitlements.service';
import { FEATURES, PLANS, FeatureKey } from '../../billing/plans';
import { MANDATORY_MODULES, MODULE_DEPENDENTS, TOGGLEABLE_MODULES, effectiveDisabled, validateDisabled } from '../../billing/modules';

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
  @IsOptional() @IsArray() @ArrayMaxSize(6) @Type(() => Number) @IsInt({ each: true }) @Min(0, { each: true }) @Max(6, { each: true }) weeklyOffDays?: number[];
}

@Injectable()
export class CompanyService {
  constructor(private prisma: PrismaService, private entitlements: EntitlementsService) {}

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

  update(companyId: string, dto: UpdateCompanyDto) {
    return this.prisma.company.update({ where: { id: companyId }, data: dto });
  }
}
