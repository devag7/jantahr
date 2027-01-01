'use client';
import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MailCheck } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Field, FormGrid } from '@/components/common/field';
import { AuthHeading, FormError, PASSWORD_HINT, PasswordInput, SubmitButton, validPassword } from '@/components/auth/auth-form';
import { FinishWorkspace } from '@/components/auth/finish-workspace';
import { GoogleSignIn } from '@/components/auth/supabase-sign-in';
import { useAuth } from '@/hooks/auth/use-auth';
import { useSignup } from '@/hooks/auth/use-login';
import { useStates } from '@/hooks/org/use-org';
import { errorMessage } from '@/lib/api/client';
import { INDIAN_STATES } from '@/lib/india';
import { ROUTES } from '@/lib/constants';
import { PLANS, TRIAL_DAYS, formatRupees } from '@/lib/plans';
import { planChoiceFrom } from '@/services/auth/auth.service';
import { useAuthStore } from '@/stores/auth/auth-store';
import { trackConversion } from '@/components/analytics/site-analytics';

const FREE_LIMIT = PLANS.find((p) => p.key === 'FREE')?.maxEmployees ?? 20;
const FREE_PAYROLL = PLANS.find((p) => p.key === 'FREE')?.freePayrollMax ?? 0;

const noSubscribe = () => () => {};

/** The plan chosen on the pricing page (?plan=STANDARD|PROFESSIONAL&cycle=…), named with its per-employee price. */
function chosenPlanLine(search: string): string | null {
  const q = new URLSearchParams(search);
  const plan = PLANS.find((p) => p.key === q.get('plan') && (p.key === 'STANDARD' || p.key === 'PROFESSIONAL'));
  if (!plan?.pricePaise) return null;
  const cycle = q.get('cycle') === 'MONTHLY' ? 'MONTHLY' : 'ANNUAL';
  return `You chose ${plan.name}: ${formatRupees(plan.pricePaise[cycle])} per employee a month${cycle === 'ANNUAL' ? ', billed yearly' : ''}, minimum ${plan.minSeats}. No card is needed for the trial; you pay only when you choose a plan.`;
}

export default function SignupPage() {
  const router = useRouter();
  const signup = useSignup();
  const { status } = useAuth();
  const states = useStates();
  const [f, setF] = React.useState({ companyName: '', state: 'Maharashtra', firstName: '', lastName: '', email: '', password: '' });
  const [error, setError] = React.useState<string | null>(null);
  const [confirm, setConfirm] = React.useState(false);
  const planLine = React.useSyncExternalStore(noSubscribe, () => chosenPlanLine(window.location.search), () => null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    // the workspace is created from these after the email link is opened: catch what the API would refuse now, not then
    if (f.companyName.trim().length < 2) return setError('Enter your company name.');
    if (f.firstName.trim().length < 2) return setError('Enter your first name (at least 2 letters).');
    if (!validPassword(f.password)) return setError(PASSWORD_HINT);
    setError(null);
    // arriving from the pricing page with ?plan=…&cycle=…: land on Billing with that plan picked; the trial runs meanwhile.
    // The choice is kept with the account, so it survives the email confirmation link too.
    const choice = typeof window !== 'undefined' ? planChoiceFrom(new URLSearchParams(window.location.search)) : null;
    signup.mutate({ ...f, companyName: f.companyName.trim(), firstName: f.firstName.trim(), lastName: f.lastName.trim(), email: f.email.trim(), choice }, {
      onSuccess: (r) => {
        if (r === 'confirm-email' || r === 'authenticated') trackConversion('sign_up', { method: 'email' });
        if (r === 'confirm-email') setConfirm(true);
        else if (r === 'authenticated') router.replace(useAuthStore.getState().takeLanding() ?? ROUTES.DASHBOARD);
        else setError(useAuthStore.getState().notice ?? 'The workspace could not be created. Try signing in.');
      },
      onError: (err) => setError(errorMessage(err)),
    });
  };

  if (confirm) {
    return (
      <div>
        <MailCheck className="mb-5 h-10 w-10 text-success" />
        <AuthHeading title="Confirm your email" subtitle={`We sent a link to ${f.email}. Open it on this device and your workspace, ${f.companyName}, is created straight away.`} />
        <Link href="/login" className="text-caption font-semibold text-primary hover:underline">Back to sign in</Link>
      </div>
    );
  }

  // signed in with Google but no JantaHR account yet: name the company to finish
  if (status === 'no-account') return <FinishWorkspace />;

  return (
    <>
      <AuthHeading title="Create your workspace" subtitle={`Free for up to ${FREE_LIMIT} employees${FREE_PAYROLL ? `, with payroll free up to ${FREE_PAYROLL}` : ''}. Every new company gets a ${TRIAL_DAYS}-day trial of payroll and all modules, no card needed.`} />
      {planLine && <p className="-mt-2 mb-6 text-caption font-semibold">{planLine}</p>}
      <GoogleSignIn signup divider="or sign up with email" />
      <form onSubmit={submit} className="space-y-4">
        <FormError message={error} />
        <Field label="Company name" htmlFor="company" required><Input id="company" required value={f.companyName} onChange={set('companyName')} /></Field>
        <Field label="State of registration" htmlFor="state" hint="Used for professional tax and labour welfare fund">
          <NativeSelect id="state" value={f.state} onChange={set('state')}>{(states.data ?? INDIAN_STATES).map((s) => <option key={s}>{s}</option>)}</NativeSelect>
        </Field>
        <FormGrid>
          <Field label="First name" htmlFor="fn" required><Input id="fn" required value={f.firstName} onChange={set('firstName')} /></Field>
          <Field label="Last name" htmlFor="ln"><Input id="ln" value={f.lastName} onChange={set('lastName')} /></Field>
        </FormGrid>
        <Field label="Work email" htmlFor="email" required><Input id="email" type="email" required value={f.email} onChange={set('email')} /></Field>
        <Field label="Password" htmlFor="pw" hint={PASSWORD_HINT} required><PasswordInput id="pw" autoComplete="new-password" required value={f.password} onChange={set('password')} /></Field>
        <SubmitButton loading={signup.isPending}>Create workspace</SubmitButton>
      </form>
      <p className="mt-6 text-caption text-muted-foreground">Already have an account? <Link href="/login" className="font-semibold text-primary hover:underline">Sign in</Link></p>
    </>
  );
}
