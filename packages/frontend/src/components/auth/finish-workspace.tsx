'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Field, FormGrid } from '@/components/common/field';
import { AuthHeading, FormError, SubmitButton } from '@/components/auth/auth-form';
import { trackConversion } from '@/components/analytics/site-analytics';
import { useStates } from '@/hooks/org/use-org';
import { errorMessage } from '@/lib/api/client';
import { ROUTES } from '@/lib/constants';
import { INDIAN_STATES } from '@/lib/india';
import { authService } from '@/services/auth/auth.service';
import { useAuthStore } from '@/stores/auth/auth-store';

/**
 * Second step of a Google sign-up: the person is signed in with Google but has no JantaHR account yet. They name the
 * company (and check the name Google gave us); the workspace is created only when they press the button, never from
 * guessed details. A `?plan=` from the pricing page (kept across Google by the callback) lands them on Billing.
 */
export function FinishWorkspace() {
  const router = useRouter();
  const states = useStates();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const logout = useAuthStore((s) => s.logout);
  const [email, setEmail] = React.useState('');
  const [f, setF] = React.useState({ companyName: '', state: 'Maharashtra', firstName: '', lastName: '' });
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  React.useEffect(() => {
    let live = true;
    authService.signedInProfile()
      .then((p) => { if (!live) return; setEmail(p.email); setF((s) => ({ ...s, firstName: s.firstName || p.firstName, lastName: s.lastName || p.lastName })); })
      .catch(() => undefined);
    return () => { live = false; };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.companyName.trim().length < 2) return setError('Enter your company name.');
    if (f.firstName.trim().length < 2) return setError('Enter your first name.');
    setError(null);
    setBusy(true);
    try {
      await authService.provision({ companyName: f.companyName.trim(), state: f.state, firstName: f.firstName.trim(), lastName: f.lastName.trim() });
      trackConversion('sign_up', { method: 'google' });
      if ((await bootstrap()) !== 'authenticated') throw new Error('Your workspace was created. Sign in to open it.');
      const plan = new URLSearchParams(window.location.search).get('plan');
      router.replace(plan === 'STANDARD' || plan === 'PROFESSIONAL' ? `/hr/billing?plan=${plan}` : ROUTES.DASHBOARD);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <>
      <AuthHeading title="Name your workspace" subtitle="One last step. Leave types, salary structure and holidays are pre-configured for India." />
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError message={error} />
        {email && (
          <div className="flex items-center justify-between gap-3 rounded-md bg-muted px-4 py-3 text-caption">
            <span className="min-w-0 truncate">Signed in as <span className="font-semibold">{email}</span></span>
            <Button type="button" variant="link" className="h-auto shrink-0 p-0 text-caption" onClick={() => void logout()}>Use another account</Button>
          </div>
        )}
        <Field label="Company name" htmlFor="company" required><Input id="company" required autoFocus value={f.companyName} onChange={set('companyName')} /></Field>
        <Field label="State of registration" htmlFor="state" hint="Used for professional tax and labour welfare fund">
          <NativeSelect id="state" value={f.state} onChange={set('state')}>{(states.data ?? INDIAN_STATES).map((s) => <option key={s}>{s}</option>)}</NativeSelect>
        </Field>
        <FormGrid>
          <Field label="First name" htmlFor="fn" required><Input id="fn" required value={f.firstName} onChange={set('firstName')} /></Field>
          <Field label="Last name" htmlFor="ln"><Input id="ln" value={f.lastName} onChange={set('lastName')} /></Field>
        </FormGrid>
        <SubmitButton loading={busy}>Create workspace</SubmitButton>
      </form>
    </>
  );
}
