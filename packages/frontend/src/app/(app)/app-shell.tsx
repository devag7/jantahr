'use client';
import * as React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AssistantWidget } from '@/components/assistant/assistant-widget';
import { PlanGate } from '@/components/billing/plan-gate';
import { TrialBanner } from '@/components/billing/trial-banner';
import { ProductTour } from '@/components/onboarding/product-tour';
import { GlobalNav } from '@/components/layout/global-nav';
import { SideNav, useSidebarMode } from '@/components/layout/side-nav';
import { SubNav } from '@/components/layout/sub-nav';
import { TabBar } from '@/components/layout/tab-bar';
import { TopBar } from '@/components/layout/top-bar';
import { useDesktop } from '@/hooks/layout/use-desktop';
import { Spinner } from '@/components/common/states';
import { useAuth } from '@/hooks/auth/use-auth';
import { ROUTES } from '@/lib/constants';

/** Authenticated shell. From 834px: a left sidebar with every section and page, and a frosted top bar with search,
 * notifications and the account menu. Below that (phones, the Android app, the iPhone web app): the black bar, the
 * frosted sub-nav and the tab bar at the bottom. Parchment canvas. Redirects anonymous users to sign-in. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { status, user } = useAuth();
  const desktop = useDesktop();
  const [mode, setMode] = useSidebarMode();

  React.useEffect(() => {
    // a two-factor step or an unlinked sign-in is finished on the sign-in page
    if (status === 'anonymous' || status === 'mfa' || status === 'no-account') router.replace(`${ROUTES.LOGIN}?next=${encodeURIComponent(pathname)}`);
    else if (status === 'authenticated' && user?.mustChangePassword && pathname !== ROUTES.CHANGE_PASSWORD) router.replace(ROUTES.CHANGE_PASSWORD);
  }, [status, user, pathname, router]);

  if (status !== 'authenticated' || !user) {
    return <div className="flex min-h-[100dvh] items-center justify-center"><Spinner className="h-6 w-6 text-muted-foreground" /></div>;
  }
  return (
    // --tabbar: room the phone tab bar takes at the bottom (0 from 834px), for the Help button and sticky save bars
    <div className="flex min-h-[100dvh] [--tabbar:calc(theme(spacing.tabbar)+env(safe-area-inset-bottom))] min-[834px]:[--tabbar:0px]">
      {desktop && <SideNav mode={mode} onModeChange={setMode} />}
      <div className="min-w-0 flex-1">
        {desktop ? <TopBar mode={mode} /> : <><GlobalNav /><SubNav /></>}
        <TrialBanner />
        <main className="mx-auto max-w-[1440px] px-4 pb-[calc(var(--tabbar)+6rem)] pt-8 lg:px-8"><PlanGate>{children}</PlanGate></main>
      </div>
      {!desktop && <TabBar />}
      <AssistantWidget />
      <ProductTour />
    </div>
  );
}
