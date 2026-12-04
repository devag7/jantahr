import type { FeatureKey } from '@/types/billing';
import { del, get, http, patch, post, put } from '@/lib/api/client';
import { ENDPOINTS as E } from '@/lib/api/endpoints';
import type { CalendarHoliday, CompanyModules, CompanyProfile, Department, Designation, HolidayList, LeaveYearPreview, SetupStatus } from '@/types/org';
import type { Ok } from '@/types/common';

export const orgService = {
  departments: () => get<Department[]>(E.org.departments),
  createDepartment: (d: { name: string; parentDepartmentId?: string }) => post<Department>(E.org.departments, d),
  updateDepartment: (id: string, d: Partial<{ name: string; parentDepartmentId: string; headId: string }>) => patch<Department>(E.org.department(id), d),
  deleteDepartment: (id: string) => del<Ok>(E.org.department(id)),
  designations: () => get<Designation[]>(E.org.designations),
  createDesignation: (d: { name: string; description?: string }) => post<Designation>(E.org.designations, d),
  deleteDesignation: (id: string) => del<Ok>(E.org.designation(id)),
  company: () => get<CompanyProfile>(E.company.get),
  updateCompany: (d: Partial<CompanyProfile>) => patch<CompanyProfile>(E.company.get, d),
  setLogo: (dataUrl: string) => put<{ logo: string }>(E.company.logo, { dataUrl }),
  removeLogo: () => del<{ logo: null }>(E.company.logo),
  /** The logo as an object URL for previews (small, so always streamed through the API). */
  logoUrl: async () => URL.createObjectURL((await http.get<Blob>(E.company.logo, { responseType: 'blob' })).data),
  setupStatus: () => get<SetupStatus>(E.company.setupStatus),
  modules: () => get<CompanyModules>(E.company.modules),
  setModules: (disabled: FeatureKey[]) => put<CompanyModules>(E.company.modules, { disabled }),
  leaveYearPreview: (startMonth: number) => get<LeaveYearPreview>(E.company.leaveYearPreview, { startMonth }),
  setLeaveYear: (startMonth: number) => put<LeaveYearPreview>(E.company.leaveYear, { startMonth }),
  states: () => get<string[]>(E.company.states),
  holidayCalendar: (year: number) => get<CalendarHoliday[]>(E.holidays.calendar, { year }),
  holidayLists: (year?: number) => get<HolidayList[]>(E.holidays.lists, { year }),
  createHolidayList: (d: Omit<HolidayList, 'id' | 'isDefault'> & { isDefault?: boolean }) => post<HolidayList>(E.holidays.lists, d),
  updateHolidayList: (id: string, d: Partial<HolidayList>) => patch<HolidayList>(E.holidays.list(id), d),
  deleteHolidayList: (id: string) => del<Ok>(E.holidays.list(id)),
};
