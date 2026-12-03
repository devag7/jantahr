'use client';
import { useAuth } from '@/hooks/auth/use-auth';
import type { FeatureKey } from '@/types/billing';

/**
 * Whether a module is on for the signed-in user's company. A Super Admin can switch modules off under Settings >
 * Modules; switched-off modules are hidden everywhere, including Home widgets that would otherwise call their API.
 */
export function useModuleOn() {
  const { user } = useAuth();
  const off = user?.disabledModules ?? [];
  return (feature: FeatureKey) => !off.includes(feature);
}
