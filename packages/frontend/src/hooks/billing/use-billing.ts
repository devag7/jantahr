'use client';
import { useQuery } from '@tanstack/react-query';
import { useApiMutation } from '@/hooks/common/use-api-mutation';
import { useAuth } from '@/hooks/auth/use-auth';
import { billingService } from '@/services/billing/billing.service';
import type { FeatureKey } from '@/types/billing';

const B = [['billing']] as const;
export const useEntitlements = () => {
  const { isAuthenticated } = useAuth();
  return useQuery({ queryKey: ['billing', 'entitlements'], queryFn: billingService.entitlements, enabled: isAuthenticated, staleTime: 60_000 });
};
/** 'full' | 'read' | 'none' | undefined (still loading) */
export function useFeatureAccess(feature?: FeatureKey) {
  const q = useEntitlements();
  if (!feature) return 'full' as const;
  if (!q.data) return undefined;
  if (q.data.disabledModules?.includes(feature)) return 'off' as const;
  if (q.data.features.includes(feature)) return 'full' as const;
  if (q.data.readOnlyFeatures.includes(feature)) return 'read' as const;
  return 'none' as const;
}
export const useBillingOverview = () => useQuery({ queryKey: ['billing', 'overview'], queryFn: billingService.overview });
// the billing page reports checkout errors itself (one message for the whole flow), so these stay silent
export const useCheckout = () => useApiMutation(billingService.checkout, { silentError: true });
export const useConfirmCheckout = () => useApiMutation(billingService.confirm, {
  invalidate: [...B], silentError: true,
  // bought during the trial: the plan waits for the trial to end, and so does the first charge
  success: (d) => (d.subscription?.status === 'TRIALING' ? 'Payment method saved. Your plan starts when the trial ends' : 'Your plan is active'),
});
export const useChangeSeats = () => useApiMutation((seats: number) => billingService.seats(seats), { invalidate: [...B], success: 'Seats updated' });
export const useCancelScheduledPlan = () => useApiMutation(() => billingService.cancel(), { invalidate: [...B], success: 'Plan cancelled. Your free trial carries on' });
export const useCancelSubscription = () => useApiMutation(() => billingService.cancel(), { invalidate: [...B], success: 'Subscription will end at the close of this period' });
