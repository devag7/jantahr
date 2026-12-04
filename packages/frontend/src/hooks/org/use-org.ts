'use client';
import { useQuery } from '@tanstack/react-query';
import { useApiMutation } from '@/hooks/common/use-api-mutation';
import { orgService } from '@/services/org/org.service';
import { useAuthStore } from '@/stores/auth/auth-store';
import type { FeatureKey } from '@/types/billing';
import type { CompanyProfile, HolidayList } from '@/types/org';

export const useDepartments = () => useQuery({ queryKey: ['org', 'departments'], queryFn: orgService.departments, staleTime: 60_000 });
export const useDesignations = () => useQuery({ queryKey: ['org', 'designations'], queryFn: orgService.designations, staleTime: 60_000 });
export const useCompany = () => useQuery({ queryKey: ['org', 'company'], queryFn: orgService.company, staleTime: 60_000 });
/** First-run checklist; lives under the `org` key so saving settings refreshes it. */
export const useSetupStatus = (enabled = true) => useQuery({ queryKey: ['org', 'setup-status'], queryFn: orgService.setupStatus, enabled, staleTime: 30_000 });
export const useStates = () => useQuery({ queryKey: ['org', 'states'], queryFn: orgService.states, staleTime: Infinity });
export const useHolidayCalendar = (year: number) => useQuery({ queryKey: ['org', 'holiday-calendar', year], queryFn: () => orgService.holidayCalendar(year) });
export const useHolidayLists = (year?: number) => useQuery({ queryKey: ['org', 'holiday-lists', year], queryFn: () => orgService.holidayLists(year) });

const inv = [['org']] as const;
export const useCreateDepartment = () => useApiMutation(orgService.createDepartment, { invalidate: [...inv], success: 'Department created' });
export const useDeleteDepartment = () => useApiMutation(orgService.deleteDepartment, { invalidate: [...inv], success: 'Department deleted' });
export const useCreateDesignation = () => useApiMutation(orgService.createDesignation, { invalidate: [...inv], success: 'Designation created' });
export const useDeleteDesignation = () => useApiMutation(orgService.deleteDesignation, { invalidate: [...inv], success: 'Designation deleted' });
/** Preview of the uploaded logo; keyed on the stored file so a new upload refetches it. */
export const useCompanyLogo = (key: string | null | undefined) => useQuery({ queryKey: ['org', 'company-logo', key], queryFn: orgService.logoUrl, enabled: !!key, staleTime: Infinity });
export const useSetCompanyLogo = () => useApiMutation(orgService.setLogo, { invalidate: [...inv], success: 'Logo saved. It now appears on payslips, tax statements and letters' });
export const useRemoveCompanyLogo = () => useApiMutation(orgService.removeLogo, { invalidate: [...inv], success: 'Logo removed' });
export const useUpdateCompany = () => useApiMutation((d: Partial<CompanyProfile>) => orgService.updateCompany(d), { invalidate: [...inv], success: 'Company settings saved' });
export const useCreateHolidayList = () => useApiMutation((d: Parameters<typeof orgService.createHolidayList>[0]) => orgService.createHolidayList(d), { invalidate: [...inv], success: 'Holiday list created' });
export const useUpdateHolidayList = () => useApiMutation((v: { id: string; data: Partial<HolidayList> }) => orgService.updateHolidayList(v.id, v.data), { invalidate: [...inv], success: 'Holiday list saved' });
export const useDeleteHolidayList = () => useApiMutation(orgService.deleteHolidayList, { invalidate: [...inv], success: 'Holiday list deleted' });

export const useCompanyModules = () => useQuery({ queryKey: ['org', 'modules'], queryFn: orgService.modules });
/** What switching the leave year to `startMonth` would do (Super Admin); only fetched while a different pattern is picked. */
export const useLeaveYearPreview = (startMonth: number, enabled: boolean) => useQuery({ queryKey: ['org', 'leave-year', startMonth], queryFn: () => orgService.leaveYearPreview(startMonth), enabled });
export const useSetLeaveYear = () => useApiMutation((startMonth: number) => orgService.setLeaveYear(startMonth), { invalidate: [['org'], ['leave']], success: 'Leave year changed' });
/** Saves the switched-off list, then reloads the session so navigation and Home pick it up at once. */
export function useSetCompanyModules() {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  return useApiMutation((disabled: FeatureKey[]) => orgService.setModules(disabled), {
    invalidate: [['org', 'modules'], ['billing']], success: 'Modules saved', onSuccess: () => { void bootstrap(); },
  });
}
