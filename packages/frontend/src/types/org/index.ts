import type { FeatureKey } from '@/types/billing';
export interface Department { id: string; name: string; parentDepartmentId: string | null; headId: string | null; employeeCount: number }
export interface Designation { id: string; name: string; description: string | null; employeeCount: number }
export interface CompanyProfile {
  id: string; name: string; legalName: string; logo?: string | null; leaveYearStartMonth?: number; registrationNumber: string | null; pan: string | null; tan: string | null; pfNumber: string | null; esiNumber: string | null;
  ptRegistration: string | null; gstin: string | null; address: string | null; city: string | null; state: string | null; pincode: string | null; phone: string | null; email: string | null;
  website: string | null; pfEnabled: boolean; esiEnabled: boolean; ptEnabled: boolean; lwfEnabled: boolean; isMetroCity: boolean; weeklyOffDays: number[];
  /** Paid plans only: leave the "Made with JantaHR" line off payslip PDFs. */
  hidePayslipCredit?: boolean;
}
export interface HolidayItem { id?: string; name: string; date: string; isOptional: boolean }
export interface HolidayList { id: string; name: string; year: number; state: string | null; isDefault: boolean; holidays: HolidayItem[] }
export interface CalendarHoliday { date: string; name: string; isOptional: boolean }

export type SetupStepKey = 'company' | 'org' | 'holidays' | 'employees' | 'salary' | 'payroll';
export interface SetupStatus { steps: { key: SetupStepKey; done: boolean }[]; done: number; total: number; complete: boolean; companyCreatedAt: string }

/** Settings > Modules (Super Admin): what can be switched off, and what is always on. */
export interface CompanyModule {
  key: FeatureKey; label: string; enabled: boolean;
  /** Stored as off by the Super Admin (a module can also be off because a module it needs is off). */
  switchedOff: boolean;
  /** The company's plan includes it (always true on a self-hosted install). */
  inPlan: boolean;
  /** Modules this one needs; switching one of them off switches this off too. */
  dependsOn: FeatureKey[];
  /** Modules that need this one. */
  dependents: FeatureKey[];
}
export interface CompanyModules { mandatory: { key: FeatureKey; label: string }[]; modules: CompanyModule[] }

/** GET /company/leave-year/preview: what switching the leave year would do. */
export interface LeaveYearPreview {
  current: string; next: string; changes: boolean; message: string;
  stretchTo?: string | null; firstNewYear?: string; allocations?: number; employees?: number; earlyAllocations?: number; blocked?: string | null; done?: boolean;
}
