import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { Alert, Platform } from 'react-native';
import type { AttendanceRequest, MonthLog, PunchInput, PunchStatus, RequestType } from '@/types/attendance';
import type { Entitlements, FeatureKey } from '@/types/billing';
import { useAuth } from '@/auth/auth';
import type { Paginated } from '@/types/common';
import type { DirectoryEntry, Employee, EmployeeDocument, OrgNode } from '@/types/employees';
import type { AppNotification, NotificationList, Policy } from '@/types/engagement';
import type { ExpenseClaim, TravelRequest } from '@/types/expenses';
import type { CompOffRequest, LeaveApplication, LeaveApplyInput, LeaveBalance, LeavePreview, LeaveType } from '@/types/leave';
import type { CalendarHoliday } from '@/types/org';
import type { Slip } from '@/types/payroll';
import type { Separation } from '@/types/lifecycle';
import type { Appraisal, AppraisalDetail, Goal, GoalInput, PendingGoal } from '@/types/performance';
import type { EssDashboard, ManagerDashboard } from '@/types/reports';
import { ApiError, api, errorMessage } from '@/lib/api';
import { locationAdvice, type LocationProblem } from './device';
import { setSwitchedOff } from '@/lib/nav';
import { useToast } from '@/ui/overlays';

/** A write that refreshes what it changed, confirms with a toast and explains failures in plain words. */
export function useAction<V, R>(fn: (v: V) => Promise<R>, opts: {
  invalidate?: QueryKey[]; success?: string | ((r: R, v: V) => string);
  /** A better sentence for some failures (null keeps the API's own message). */
  errorText?: (e: unknown, v: V) => string | null;
} = {}) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: fn,
    onSuccess: (r, v) => {
      for (const key of opts.invalidate ?? []) void qc.invalidateQueries({ queryKey: key });
      if (opts.success) toast(typeof opts.success === 'function' ? opts.success(r, v) : opts.success);
    },
    // a dialog on the phone (it must be read); the browser preview has no native dialogs
    onError: (e, v) => {
      const message = opts.errorText?.(e, v) ?? errorMessage(e);
      if (Platform.OS === 'web') toast(message, 'error'); else Alert.alert('That did not work', message);
    },
  });
}

// ---------- home ----------
export const useEss = () => useQuery({ queryKey: ['ess'], queryFn: () => api.get<EssDashboard>('/reports/dashboard/ess') });
export const useManagerDashboard = (enabled: boolean) => useQuery({ queryKey: ['manager'], queryFn: () => api.get<ManagerDashboard>('/reports/dashboard/manager'), enabled });
// a minute, so a module the Super Admin switches off disappears soon after the app comes back to the front
export const useEntitlements = () => useQuery({
  queryKey: ['entitlements'], staleTime: 60_000,
  queryFn: async () => { const e = await api.get<Entitlements>('/billing/entitlements'); setSwitchedOff(e.disabledModules); return e; },
});
/** Features outside the company's plan are hidden rather than shown and refused (no purchase screens in the app). */
export function useHasFeature(feature: FeatureKey) {
  const e = useEntitlements();
  const { user } = useAuth();
  // until entitlements load (cold start, offline) use the switches that came with sign-in, so a switched-off module
  // never flashes on screen; plan limits are only known once entitlements arrive
  if (!e.data) return !(user?.disabledModules ?? []).includes(feature);
  return e.data.features.includes(feature) || e.data.readOnlyFeatures.includes(feature);
}

// ---------- attendance ----------
export const usePunchStatus = (enabled = true) => useQuery({ queryKey: ['punch'], queryFn: () => api.get<PunchStatus>('/attendance/status'), refetchInterval: 60_000, enabled });
/** `location` says why the phone sent no position (or only an approximate one); it is not sent to the API. */
type PunchVars = PunchInput & { location?: { problem?: LocationProblem; approximate?: boolean } };
export const usePunch = () => useAction(({ location: _location, ...d }: PunchVars) => api.post<PunchStatus>('/attendance/punch', d), {
  invalidate: [['punch'], ['ess'], ['attendance']], success: (s) => (s.checkedIn ? 'Checked in' : 'Checked out'),
  // a geo-fenced office refuses a check-in with no position, or from too far: say what to do on this phone
  errorText: (e, v) => {
    if (!(e instanceof ApiError) || e.status !== 400) return null;
    if (/location is required/i.test(e.message)) return locationAdvice(v.location?.problem, false);
    if (/can be marked within/i.test(e.message) && v.location?.approximate) return `${e.message} ${locationAdvice(undefined, true)}`;
    return null;
  },
});
export const useMonthLog = (year: number, month: number) => useQuery({ queryKey: ['attendance', 'month', year, month], queryFn: () => api.get<MonthLog>('/attendance/me', { year, month }) });
export const useMyAttendanceRequests = () => useQuery({ queryKey: ['attendance', 'requests', 'mine'], queryFn: () => api.get<AttendanceRequest[]>('/attendance/requests') });
export const useCreateAttendanceRequest = () => useAction(
  (d: { fromDate: string; toDate?: string; requestType: RequestType; halfDay?: boolean; reason: string }) => api.post<AttendanceRequest>('/attendance/requests', d),
  { invalidate: [['attendance'], ['approvals']], success: 'Request sent for approval' },
);

// ---------- leave ----------
export const useLeaveBalance = () => useQuery({ queryKey: ['leave', 'balance'], queryFn: () => api.get<LeaveBalance[]>('/leave/balance') });
export const useLeaveTypes = () => useQuery({ queryKey: ['leave', 'types'], queryFn: () => api.get<LeaveType[]>('/leave/types'), staleTime: 10 * 60_000 });
export const useMyLeaves = () => useQuery({ queryKey: ['leave', 'mine'], queryFn: () => api.get<Paginated<LeaveApplication>>('/leave/applications', { scope: 'mine', limit: 50 }) });
export const previewLeave = (d: LeaveApplyInput) => api.post<LeavePreview>('/leave/preview', d);
export const useApplyLeave = () => useAction((d: LeaveApplyInput) => api.post<LeaveApplication>('/leave/applications', d), {
  invalidate: [['leave'], ['ess'], ['approvals']], success: 'Leave applied. Your manager has been told.',
});
export const useCancelLeave = () => useAction((id: string) => api.post<LeaveApplication>(`/leave/applications/${id}/cancel`), { invalidate: [['leave'], ['ess']], success: 'Leave cancelled' });
export const useHolidays = (year: number) => useQuery({ queryKey: ['holidays', year], queryFn: () => api.get<CalendarHoliday[]>('/holidays/calendar', { year }), staleTime: 60 * 60_000 });
export const useMyCompOff = () => useQuery({ queryKey: ['leave', 'comp-off', 'mine'], queryFn: () => api.get<CompOffRequest[]>('/leave/comp-off') });
export const useRequestCompOff = () => useAction(
  (d: { workFromDate: string; workEndDate?: string; halfDay?: boolean; reason: string }) => api.post<CompOffRequest>('/leave/comp-off', d),
  { invalidate: [['leave'], ['approvals']], success: 'Comp-off request sent' },
);

// ---------- pay ----------
export const useMySlips = () => useQuery({ queryKey: ['slips'], queryFn: () => api.get<Slip[]>('/payroll/payslips/me') });
export const useSlip = (id: string) => useQuery({ queryKey: ['slips', id], queryFn: () => api.get<Slip>(`/payroll/payslips/${id}`) });

// ---------- expenses ----------
export const useExpenseCategories = () => useQuery({ queryKey: ['expenses', 'categories'], queryFn: () => api.get<string[]>('/expenses/categories'), staleTime: 10 * 60_000 });
export const useMyClaims = () => useQuery({ queryKey: ['expenses', 'mine'], queryFn: () => api.get<ExpenseClaim[]>('/expenses/claims', { scope: 'mine' }) });
export const useCreateClaim = () => useAction(
  (d: { title: string; items: { expenseDate: string; category: string; description?: string; amount: number; receiptUrl?: string }[]; submit?: boolean }) => api.post<ExpenseClaim>('/expenses/claims', d),
  { invalidate: [['expenses'], ['approvals']], success: (c) => (c.status === 'SUBMITTED' ? 'Claim submitted for approval' : 'Claim saved as a draft') },
);
export const useSubmitClaim = () => useAction((id: string) => api.post<ExpenseClaim>(`/expenses/claims/${id}/submit`), { invalidate: [['expenses'], ['approvals']], success: 'Claim submitted for approval' });
export const useDeleteClaim = () => useAction((id: string) => api.del(`/expenses/claims/${id}`), { invalidate: [['expenses']], success: 'Draft deleted' });

// ---------- people ----------
// the whole directory once; search and the department filter run on the phone. The API returns at most
// DIRECTORY_CAP people, so a company that big also searches on the server (`search`) to reach everyone.
export const DIRECTORY_CAP = 500;
export const useDirectory = (search?: string, enabled = true) => useQuery({
  queryKey: ['people', 'directory', search ?? ''], enabled, staleTime: 10 * 60_000,
  queryFn: () => api.get<DirectoryEntry[]>('/employees/directory', search ? { search } : undefined),
});
export const useOrgChart = () => useQuery({ queryKey: ['people', 'org'], queryFn: () => api.get<OrgNode[]>('/employees/org-chart'), staleTime: 10 * 60_000 });

// ---------- goals and reviews ----------
export const useMyGoals = (on = true) => useQuery({ queryKey: ['goals', 'mine'], queryFn: () => api.get<Goal[]>('/performance/goals'), enabled: on });
export const useMyAppraisals = (on = true) => useQuery({ queryKey: ['appraisals', 'mine'], queryFn: () => api.get<Appraisal[]>('/performance/appraisals/mine'), enabled: on });
export const useAppraisal = (id: string) => useQuery({ queryKey: ['appraisals', id], queryFn: () => api.get<AppraisalDetail>(`/performance/appraisals/${id}`) });
// a goal you set for yourself waits for your manager; the server refuses one that takes a period past 100% weight
export const useCreateGoal = () => useAction((d: GoalInput) => api.post<Goal>('/performance/goals', d), { invalidate: [['goals']], success: 'Goal sent to your manager' });
export const useUpdateGoal = () => useAction(({ id, ...d }: { id: string; achievedValue?: string; selfRating?: number; selfComment?: string }) => api.patch<Goal>(`/performance/goals/${id}`, d), {
  invalidate: [['goals']], success: 'Progress saved',
});
export const useSelfReview = () => useAction(({ id, ...d }: { id: string; selfRating: number; selfComment: string }) => api.post(`/performance/appraisals/${id}/self-review`, d), {
  invalidate: [['appraisals']], success: 'Self-review sent to your manager',
});

// ---------- me ----------
export const useMyProfile = () => useQuery({ queryKey: ['me', 'employee'], queryFn: () => api.get<Employee>('/employees/me') });
export const useUpdateMyProfile = () => useAction((d: Partial<Employee>) => api.patch<Employee>('/employees/me', d), { invalidate: [['me']], success: 'Profile updated' });
export const useMyDocuments = (employeeId?: string) => useQuery({ queryKey: ['me', 'documents', employeeId], queryFn: () => api.get<EmployeeDocument[]>(`/employees/${employeeId}/documents`), enabled: !!employeeId });
export const useNotifications = () => useQuery({ queryKey: ['notifications'], queryFn: () => api.get<NotificationList>('/notifications'), refetchInterval: 120_000 });
export const useMarkRead = () => useAction((n: AppNotification) => api.patch(`/notifications/${n.id}/read`), { invalidate: [['notifications']] });
export const useMarkAllRead = () => useAction(() => api.post('/notifications/read-all'), { invalidate: [['notifications']], success: 'All caught up' });
export const usePolicies = () => useQuery({ queryKey: ['policies'], queryFn: () => api.get<Policy[]>('/policies') });
export const useAcknowledge = () => useAction((id: string) => api.post(`/policies/${id}/acknowledge`), { invalidate: [['policies'], ['ess']], success: 'Acknowledged' });

// ---------- approvals ----------
export type Decision = 'approve' | 'reject';
export const usePendingLeave = (on: boolean) => useQuery({ queryKey: ['approvals', 'leave'], queryFn: () => api.get<LeaveApplication[]>('/leave/applications/pending'), enabled: on });
export const usePendingAttendance = (on: boolean) => useQuery({ queryKey: ['approvals', 'attendance'], queryFn: () => api.get<AttendanceRequest[]>('/attendance/requests', { status: 'PENDING', scope: 'approvals' }), enabled: on });
export const usePendingClaims = (on: boolean) => useQuery({ queryKey: ['approvals', 'expenses'], queryFn: () => api.get<ExpenseClaim[]>('/expenses/claims', { scope: 'team', status: 'SUBMITTED' }), enabled: on });
export const usePendingTravel = (on: boolean) => useQuery({
  queryKey: ['approvals', 'travel'], enabled: on,
  queryFn: async () => (await api.get<TravelRequest[]>('/expenses/travel', { scope: 'team' })).filter((t) => t.status === 'PENDING'),
});
export const usePendingCompOff = (on: boolean) => useQuery({
  queryKey: ['approvals', 'comp-off'], enabled: on,
  queryFn: async () => (await api.get<CompOffRequest[]>('/leave/comp-off', { scope: 'approvals' })).filter((c) => c.status === 'PENDING'),
});
export const usePendingGoals = (on: boolean) => useQuery({ queryKey: ['approvals', 'goals'], queryFn: () => api.get<PendingGoal[]>('/performance/goals/pending'), enabled: on });
/** Resignations waiting for a decision, except the approver's own. */
export const usePendingSeparations = (on: boolean, myEmployeeId?: string) => useQuery({
  queryKey: ['approvals', 'separations'], enabled: on,
  queryFn: async () => (await api.get<Separation[]>('/lifecycle/separations')).filter((s) => s.status === 'PENDING' && s.employee.id !== myEmployeeId),
});

const decided = (d: Decision) => (d === 'approve' ? 'Approved. They have been told.' : 'Rejected. They have been told.');
const decide = (path: (id: string, d: Decision) => string) => ({ id, decision, comment }: { id: string; decision: Decision; comment?: string }) =>
  api.post(path(id, decision), comment ? { comment } : {});
const approvalsKeys: QueryKey[] = [['approvals'], ['ess'], ['manager']];
export const useDecideLeave = () => useAction(decide((id, d) => `/leave/applications/${id}/${d}`), { invalidate: approvalsKeys, success: (_r, v) => decided(v.decision) });
export const useDecideAttendance = () => useAction(decide((id, d) => `/attendance/requests/${id}/${d}`), { invalidate: approvalsKeys, success: (_r, v) => decided(v.decision) });
export const useDecideClaim = () => useAction(decide((id, d) => `/expenses/claims/${id}/${d}`), { invalidate: approvalsKeys, success: (_r, v) => decided(v.decision) });
export const useDecideTravel = () => useAction(decide((id, d) => `/expenses/travel/${id}/${d}`), { invalidate: approvalsKeys, success: (_r, v) => decided(v.decision) });
export const useDecideCompOff = () => useAction(decide((id, d) => `/leave/comp-off/${id}/${d}`), { invalidate: approvalsKeys, success: (_r, v) => decided(v.decision) });
export const useDecideGoal = () => useAction(decide((id, d) => `/performance/goals/${id}/${d}`), { invalidate: approvalsKeys, success: (_r, v) => decided(v.decision) });
export const useDecideSeparation = () => useAction(decide((id, d) => `/lifecycle/separations/${id}/${d}`), { invalidate: approvalsKeys, success: (_r, v) => decided(v.decision) });
export { decided };
