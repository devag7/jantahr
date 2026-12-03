import * as React from 'react';
import { router } from 'expo-router';
import { useHasFeature } from '@/features/queries';
import type { FeatureKey } from '@/types/billing';
import { Button, EmptyState } from '@/ui/kit';

/**
 * Screens of a module the company switched off (web: Settings > Modules) show this instead of loading, whichever way
 * they were reached: an old notification, a push tap, or being open when the switch changed.
 */
export function ModuleGate({ feature, children }: { feature: FeatureKey; children: React.ReactNode }) {
  if (useHasFeature(feature)) return <>{children}</>;
  return (
    <EmptyState
      icon="power-outline"
      title="Switched off for your company"
      message="Your administrator has switched this part of JantaHR off. Everything else works as usual."
      action={<Button title="Go to Home" kind="secondary" compact onPress={() => router.replace('/' as never)} />}
    />
  );
}
