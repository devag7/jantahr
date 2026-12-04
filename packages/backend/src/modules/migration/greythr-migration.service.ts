import { BadRequestException, Injectable } from '@nestjs/common';
import { Role } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AuthUser } from '../../common/types';
import { isoDate, todayIST } from '../../common/utils/dates';
import { errorMessage } from '../../common/utils/errors';
import { PrismaService } from '../../prisma/prisma.service';
import { EntitlementsService } from '../billing/entitlements.service';
import { CreateEmployeeDto, UpdateEmployeeDto } from '../core-hr/employees/employee.dto';
import { EmployeesService } from '../core-hr/employees/employees.service';
import { LeaveAllocationService } from '../leave/leave-allocation.service';
import { SalarySetupService } from '../payroll/setup/salary-setup.service';
import { FileKind } from './columns';
import { GreythrImportDto, GreythrPreviewDto } from './migration.dto';
import { buildPlan, Plan, PlannedEmployee, SheetInput } from './plan';
import { readSpreadsheet } from './spreadsheet';

export interface RowResult { row: number; employeeCode: string; name: string; status: 'created' | 'updated' | 'unchanged' | 'linked' | 'failed' | 'skipped'; messages: string[] }

const MAX_TOTAL_BASE64 = 4_000_000; // about 3 MB of files; JSON around it must stay under Vercel's 4.5 MB

/**
 * Moves a company from greytHR into JantaHR through the same services the app uses (employee create/update with
 * PAN, Aadhaar and bank numbers encrypted by CryptoService, salary assignment, leave allocation). Everything is
 * scoped to the signed-in admin's company. Preview is a dry-run that writes nothing; import executes the same plan in
 * small batches the client repeats, in two phases: people first, then reporting lines, salaries and leave balances.
 * Re-running is safe: people are matched on employee number, then email.
 */
@Injectable()
export class GreythrMigrationService {
  constructor(
    private prisma: PrismaService,
    private employees: EmployeesService,
    private salary: SalarySetupService,
    private leave: LeaveAllocationService,
    private entitlements: EntitlementsService,
  ) {}

  private sheets(dto: GreythrPreviewDto): SheetInput[] {
    const kinds = dto.files.map((f) => f.kind);
    if (new Set(kinds).size !== kinds.length) throw new BadRequestException('Upload at most one file of each kind');
    // Vercel refuses request bodies over 4.5 MB, so the files together stay under about 3 MB
    if (dto.files.reduce((n, f) => n + f.contentBase64.length, 0) > MAX_TOTAL_BASE64) throw new BadRequestException('The files together are over 3 MB. Remove columns JantaHR does not use, or import the people in two halves.');
    return dto.files.map((f) => ({ kind: f.kind as FileKind, fileName: f.fileName, rows: readSpreadsheet(f.fileName, Buffer.from(f.contentBase64, 'base64')), mapping: f.mapping }));
  }

  private async plan(actor: AuthUser, dto: GreythrPreviewDto): Promise<Plan> {
    const sheets = this.sheets(dto);
    const companyId = actor.companyId;
    // Emails used by other companies are not looked up here: the preview would reveal them in bulk. Creating such a
    // person fails at import time, row by row, like any other sign-up with a taken email.
    const [employees, departments, designations, leaveTypes, structures, ent, used] = await Promise.all([
      this.prisma.employee.findMany({ where: { companyId }, select: { id: true, employeeCode: true, email: true, firstName: true, middleName: true, lastName: true, status: true } }),
      this.prisma.department.findMany({ where: { companyId }, select: { name: true } }),
      this.prisma.designation.findMany({ where: { companyId }, select: { name: true } }),
      this.prisma.leaveType.findMany({ where: { companyId, removedAt: null }, select: { id: true, name: true, isLWP: true, isEarnedLeave: true, isCompensatory: true } }),
      this.prisma.salaryStructure.findMany({ where: { companyId }, select: { id: true, name: true, isActive: true } }),
      this.entitlements.for(companyId),
      this.prisma.employee.count({ where: { companyId, status: { not: 'LEFT' } } }),
    ]);
    return buildPlan(sheets, {
      today: isoDate(todayIST()), employees, departments: departments.map((d) => d.name), designations: designations.map((d) => d.name),
      leaveTypes, structures, selfEmployeeId: actor.employeeId ?? undefined, seats: { limit: ent.seatLimit, used },
    }, dto.options ?? {});
  }

  /** The dry-run. Leaves PAN, Aadhaar and bank numbers out of the answer: the preview does not need them. */
  async preview(actor: AuthUser, dto: GreythrPreviewDto) {
    const plan = await this.plan(actor, dto);
    const [leaveTypes, structures] = await Promise.all([
      this.prisma.leaveType.findMany({ where: { companyId: actor.companyId, removedAt: null }, select: { id: true, name: true, isLWP: true }, orderBy: { name: 'asc' } }),
      this.prisma.salaryStructure.findMany({ where: { companyId: actor.companyId, isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    ]);
    return {
      ...plan,
      employees: plan.employees.map(({ data, managerRaw, ...e }) => ({
        ...e, managerRaw, department: e.department, designation: e.designation, dateOfJoining: data.dateOfJoining, gender: data.gender,
        state: data.professionalTaxState, ctc: data.ctc,
        has: { pan: !!data.panNumber, aadhaar: !!data.aadhaarNumber, uan: !!data.uanNumber, esi: !!data.esicNumber, bank: !!data.bankAccountNumber && !!data.ifscCode },
      })),
      choices: { leaveTypes, salaryStructures: structures },
    };
  }

  async import(actor: AuthUser, dto: GreythrImportDto) {
    const plan = await this.plan(actor, dto);
    const blocking = plan.global.filter((g) => g.level === 'error');
    if (blocking.length) throw new BadRequestException(`Fix these first: ${blocking.map((g) => g.message).join(' ')}`);
    const rows = plan.employees.filter((e) => e.action !== 'skip' && !e.blocked);
    const slice = rows.slice(dto.start, dto.start + dto.size);
    const results = dto.phase === 'employees' ? await this.importPeople(actor, slice, !!dto.options?.sendWelcomeEmail) : await this.link(actor, slice, dto);
    const next = dto.start + slice.length;
    return { phase: dto.phase, total: rows.length, start: dto.start, next, done: next >= rows.length, results };
  }

  // ---- phase 1: people --------------------------------------------------------

  private async importPeople(actor: AuthUser, slice: PlannedEmployee[], welcomeEmail: boolean): Promise<RowResult[]> {
    const companyId = actor.companyId;
    const ensure = async (model: 'department' | 'designation', names: (string | undefined)[]) => {
      const wanted = [...new Set(names.filter((n): n is string => !!n))];
      const have = model === 'department'
        ? await this.prisma.department.findMany({ where: { companyId }, select: { id: true, name: true } })
        : await this.prisma.designation.findMany({ where: { companyId }, select: { id: true, name: true } });
      const map = new Map(have.map((x) => [x.name.trim().toLowerCase(), x.id]));
      for (const n of wanted) {
        if (map.has(n.toLowerCase())) continue;
        const made = model === 'department'
          ? await this.prisma.department.create({ data: { name: n, companyId } })
          : await this.prisma.designation.create({ data: { name: n, companyId } });
        map.set(n.toLowerCase(), made.id);
      }
      return map;
    };
    const depts = await ensure('department', slice.map((e) => e.department));
    const desigs = await ensure('designation', slice.map((e) => e.designation));

    const out: RowResult[] = [];
    for (const e of slice) {
      const base: Omit<RowResult, 'status' | 'messages'> = { row: e.row, employeeCode: e.employeeCode, name: e.name };
      const refs = {
        departmentId: e.department ? depts.get(e.department.toLowerCase()) : undefined,
        designationId: e.designation ? desigs.get(e.designation.toLowerCase()) : undefined,
      };
      try {
        if (e.action === 'create') {
          const dto = plainToInstance(CreateEmployeeDto, { ...e.data, ...refs, gender: e.data.gender ?? 'OTHER', employmentType: e.data.employmentType || 'Full-time' });
          await this.check(dto);
          await this.employees.create(actor, dto, { welcomeEmail, onboarding: false });
          out.push({ ...base, status: 'created', messages: [] });
        } else if (e.self) {
          out.push({ ...base, status: 'unchanged', messages: ['Your own record is not changed by the import'] });
        } else {
          // fill only what is still empty in JantaHR: a re-run never overwrites what HR has changed since
          const current = (await this.prisma.employee.findUniqueOrThrow({ where: { id: e.existingId! } })) as unknown as Record<string, unknown>;
          const blank = (k: string) => current[k] === null || current[k] === undefined || current[k] === '';
          const fill = Object.fromEntries(Object.entries({ ...e.data, ...refs }).filter(([k, v]) => v !== undefined && k in current && blank(k)));
          if (!Object.keys(fill).length) { out.push({ ...base, status: 'unchanged', messages: [] }); continue; }
          const dto = plainToInstance(UpdateEmployeeDto, fill);
          await this.check(dto);
          await this.employees.update(actor, e.existingId!, dto);
          out.push({ ...base, status: 'updated', messages: [`Filled: ${Object.keys(fill).join(', ')}`] });
        }
      } catch (err) {
        out.push({ ...base, status: 'failed', messages: [errorMessage(err)] });
      }
    }
    return out;
  }

  /** Rows never pass through the HTTP ValidationPipe, so the DTO rules are checked here. */
  private async check(dto: object) {
    const problems = await validate(dto, { whitelist: true });
    if (problems.length) throw new BadRequestException(problems.flatMap((p) => Object.values(p.constraints || {})).join('; '));
  }

  // ---- phase 2: reporting lines, salary, leave ----------------------------------

  private async link(actor: AuthUser, slice: PlannedEmployee[], dto: GreythrImportDto): Promise<RowResult[]> {
    // the opening balances belong to the leave year running today, in the company's own pattern
    const year = await this.leave.leaveYearFor(actor.companyId, todayIST());
    const out: RowResult[] = [];
    for (const e of slice) {
      const r: RowResult = { row: e.row, employeeCode: e.employeeCode, name: e.name, status: 'linked', messages: [] };
      out.push(r);
      if (!e.existingId) { r.status = 'skipped'; r.messages.push('Not in JantaHR yet: run the people step first'); continue; }
      const fail = (what: string, err: unknown) => { r.status = 'failed'; r.messages.push(`${what}: ${errorMessage(err)}`); };

      if (e.manager) {
        if (!e.manager.existingId) r.messages.push(`Manager ${e.manager.employeeCode} is not in JantaHR yet`);
        else {
          try {
            const current = await this.prisma.employee.findUniqueOrThrow({ where: { id: e.existingId }, select: { reportingManagerId: true } });
            // only where JantaHR has no manager yet: a re-run never undoes a change HR made since
            if (!current.reportingManagerId && !e.self) {
              await this.employees.update(actor, e.existingId, plainToInstance(UpdateEmployeeDto, { reportingManagerId: e.manager.existingId }));
              r.messages.push(`Reports to ${e.manager.employeeCode}`);
            }
            // a manager needs the Manager role to see their team; never lower anyone's role
            const mgr = await this.prisma.employee.findUniqueOrThrow({ where: { id: e.manager.existingId }, select: { userId: true, employeeCode: true } });
            const account = await this.prisma.user.findUniqueOrThrow({ where: { id: mgr.userId }, select: { role: true } });
            if (account.role === Role.EMPLOYEE) {
              await this.employees.update(actor, e.manager.existingId, plainToInstance(UpdateEmployeeDto, { role: Role.MANAGER }));
              r.messages.push(`${mgr.employeeCode} now has the Manager role`);
            }
          } catch (err) { fail('Reporting manager', err); }
        }
      }

      if (e.salary && dto.options?.salaryStructureId) {
        try {
          // the same pay already in place: nothing to do (keeps re-runs in a later month from adding a revision,
          // and from tripping over an approved payroll)
          const latest = await this.prisma.salaryStructureAssignment.findFirst({ where: { employeeId: e.existingId }, orderBy: { fromDate: 'desc' } });
          // and only for people with no salary yet: a revision HR made in JantaHR is never replaced by the old export
          const same = latest && latest.salaryStructureId === dto.options.salaryStructureId && Number(latest.base) === e.salary.ctc && (!e.salary.taxRegime || latest.taxRegime === e.salary.taxRegime);
          if (!latest && !e.self) {
            await this.salary.assign(actor, { employeeId: e.existingId, salaryStructureId: dto.options.salaryStructureId, fromDate: e.salary.fromDate, base: e.salary.ctc, taxRegime: e.salary.taxRegime });
            r.messages.push(`Salary ₹${e.salary.ctc.toLocaleString('en-IN')} a year from ${e.salary.fromDate}`);
          } else if (latest && !same) r.messages.push('Salary in JantaHR differs from the file; left as it is');
        } catch (err) { fail('Salary', err); }
      }

      for (const l of e.self ? [] : e.leave) {
        try {
          const res = await this.leave.setOpeningBalance(actor.companyId, e.existingId, l.leaveTypeId, l.balance, year);
          if (res.status === 'skipped') r.messages.push(res.reason!);
          else if (res.status !== 'unchanged') r.messages.push(`${l.leaveType} balance ${l.balance}`);
        } catch (err) { fail(l.leaveType, err); }
      }
    }
    return out;
  }
}
