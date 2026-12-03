import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Transform, Type, TransformFnParams } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { PrismaService } from '../../../prisma/prisma.service';
import { StorageService } from '../../../common/storage/storage.service';

const upper = ({ value }: TransformFnParams) => (typeof value === 'string' ? value.trim().toUpperCase() : value);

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

export class CompanyLogoDto {
  /** `data:image/png;base64,...` or `data:image/jpeg;base64,...`. Base64 of the 512 KB limit is about 700,000 characters. */
  @IsString() @MaxLength(720_000) dataUrl!: string;
}

/** Largest logo accepted: plenty for a sharp print header, small enough to load into every PDF. */
export const MAX_LOGO_BYTES = 512 * 1024;

/** Checks the bytes, not just the declared type: PDFs can only draw PNG and JPEG. */
export function logoKind(buf: Buffer): 'png' | 'jpeg' | null {
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  return null;
}

@Injectable()
export class CompanyService {
  constructor(private prisma: PrismaService, private storage: StorageService) {}

  /** Sets the logo printed on payslips, tax statements and letters, replacing any earlier one. */
  async setLogo(companyId: string, dataUrl: string) {
    const m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!m) throw new BadRequestException('Upload the logo as a PNG or JPEG image');
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > MAX_LOGO_BYTES) throw new BadRequestException('The logo must be 512 KB or smaller');
    const kind = logoKind(buf);
    if (!kind || kind !== m[1]) throw new BadRequestException('That file is not a PNG or JPEG image');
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
