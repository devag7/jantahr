'use client';
import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button, type ButtonProps } from '@/components/ui/button';
import { Spinner } from '@/components/common/states';
import { openRazorpay } from '@/components/billing/razorpay';
import { useAuth } from '@/hooks/auth/use-auth';
import { errorMessage } from '@/lib/api/client';
import { billingService } from '@/services/billing/billing.service';

/**
 * Pays a renewal that failed (subscription PAST_DUE). Opens Razorpay on the same subscription so the owner can confirm
 * or replace the payment method; Razorpay then charges the overdue renewal itself and its webhook makes the plan
 * active again, which removes the notice. Super Admin only (the API refuses anyone else).
 */
export function PayNowButton({ size = 'sm', variant = 'default' }: Pick<ButtonProps, 'size' | 'variant'>) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [busy, setBusy] = React.useState(false);
  const refresh = () => void qc.invalidateQueries({ queryKey: ['billing'] });

  const pay = async () => {
    setBusy(true);
    try {
      const due = await billingService.payDue();
      if (due.provider === 'razorpay') {
        await openRazorpay({ key: due.razorpayKeyId!, subscriptionId: due.subscriptionId, name: due.prefill.name, email: due.prefill.email || user?.email || '', description: 'Overdue renewal', cardChange: true });
        toast.success('Payment method confirmed. Razorpay is charging the overdue renewal now; this notice goes once the payment goes through.');
        // the charge and its webhook take a little while: look again a few times
        for (const ms of [5_000, 15_000, 45_000]) setTimeout(refresh, ms);
      } else toast.success('Overdue renewal paid (test mode)');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
      refresh();
    }
  };

  return <Button size={size} variant={variant} onClick={pay} disabled={busy}>{busy && <Spinner />}Pay now</Button>;
}
