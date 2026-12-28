'use client';
import Link from 'next/link';
import { useAuth } from '@/hooks/auth/use-auth';
import { useEntitlements } from '@/hooks/billing/use-billing';
import { useInAndroidApp } from '@/components/pwa/pwa-bootstrap';
import { PayNowButton } from '@/components/billing/pay-now';

/** Plan notices (trial countdown, failed payment, ended subscription). Cloud edition only. */
export function TrialBanner() {
  const { data } = useEntitlements();
  const { user } = useAuth();
  const androidApp = useInAndroidApp();
  if (!data?.notice || data.edition !== 'cloud') return null;
  const canBuy = user?.role === 'SUPER_ADMIN' && !androidApp;
  // a renewal that failed: the owner pays it from here, without hunting for it under Billing
  if (data.status === 'PAST_DUE' && canBuy) {
    return (
      <div className="border-b bg-card">
        <div role="status" className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-2.5 text-center text-caption lg:px-6">
          <span>{data.notice}</span><PayNowButton />
        </div>
      </div>
    );
  }
  return (
    <div className="border-b bg-card">
      <p className="mx-auto max-w-[1440px] px-4 py-2.5 text-center text-caption lg:px-6">
        {data.notice}{canBuy && <> <Link href="/hr/billing" className="text-primary hover:underline">Choose a plan</Link></>}
      </p>
    </div>
  );
}
