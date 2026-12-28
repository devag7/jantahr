'use client';
import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Lock, PowerOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { featureFor } from '@/components/layout/nav.constants';
import { useFeatureAccess } from '@/hooks/billing/use-billing';
import { useAuth } from '@/hooks/auth/use-auth';
import { useInAndroidApp } from '@/components/pwa/pwa-bootstrap';

const PLAN_FOR: Record<string, string> = {
  payroll: 'Standard', statutory: 'Standard', lifecycle: 'Standard', expenses: 'Standard', helpdesk: 'Standard',
  performance: 'Professional', recruitment: 'Professional', analytics: 'Professional', aiAssistant: 'Professional', biometric: 'Professional',
};

/**
 * Pages outside the plan show an upgrade panel (cloud), lapsed plans a read-only notice, and modules a Super Admin
 * switched off (either edition) say so instead of offering an upgrade.
 */
export function PlanGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const feature = featureFor(pathname);
  const access = useFeatureAccess(feature);
  const { user } = useAuth();
  const androidApp = useInAndroidApp();
  const canBuy = user?.role === 'SUPER_ADMIN' && !androidApp;
  if (!feature || access === 'full' || access === undefined) return <>{children}</>;
  if (access === 'off') {
    const superAdmin = user?.role === 'SUPER_ADMIN';
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center py-24 text-center">
        <PowerOff className="h-8 w-8 text-muted-foreground" aria-hidden />
        <h1 className="mt-5 text-title font-semibold">Switched off for your company</h1>
        <p className="mt-3 text-body text-muted-foreground">{superAdmin ? 'You switched this module off. Turn it back on in Settings and everything comes back as it was.' : 'Your administrator has switched this part of JantaHR off.'}</p>
        <div className="mt-8 flex gap-3">
          {superAdmin && <Button asChild><Link href="/hr/settings/modules">Open modules</Link></Button>}
          <Button asChild variant="outline"><Link href="/dashboard">Back to overview</Link></Button>
        </div>
      </div>
    );
  }
  if (access === 'read') {
    return (
      <>
        <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-5 py-3">
          <p className="text-caption"><span className="font-semibold">Read-only.</span> Your current plan does not cover this, so you can view this data but not change it. Nothing is deleted.</p>
          {canBuy && <Button asChild size="sm"><Link href="/hr/billing">Choose a plan</Link></Button>}
        </div>
        {children}
      </>
    );
  }
  const plan = PLAN_FOR[feature] ?? 'a paid';
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center py-24 text-center">
      <Lock className="h-8 w-8 text-muted-foreground" aria-hidden />
      <h1 className="mt-5 text-title font-semibold">Available on {plan}</h1>
      <p className="mt-3 text-body text-muted-foreground">This part of JantaHR is not included in your company&apos;s current plan.{canBuy ? ' You can upgrade in a couple of minutes; your data stays as it is.' : user?.role === 'SUPER_ADMIN' ? '' : ' Ask your administrator to upgrade.'}</p>
      <div className="mt-8 flex gap-3">
        {canBuy && <Button asChild><Link href="/hr/billing">See plans</Link></Button>}
        <Button asChild variant="outline"><Link href="/dashboard">Back to overview</Link></Button>
      </div>
    </div>
  );
}
