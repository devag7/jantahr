'use client';
import * as React from 'react';
import { Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/common/field';
import { Spinner } from '@/components/common/states';
import { useMagicLink } from '@/hooks/auth/use-login';
import { errorMessage } from '@/lib/api/client';
import { isCloudWeb } from '@/lib/edition';
import { authService, planChoiceFrom, signupIntent } from '@/services/auth/auth.service';

/** Google's four-colour "G", which Google's sign-in branding rules require on the button. */
const GoogleG = () => (
  <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

/**
 * Whether Google sign-in is switched on in the Supabase project. The cloud edition always has it, so it starts true there
 * and the form below does not jump when the answer arrives; a self-hosted install shows it only once Supabase says so.
 */
function useGoogleEnabled() {
  const [google, setGoogle] = React.useState(isCloudWeb && !!process.env.NEXT_PUBLIC_SUPABASE_URL);
  React.useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! } })
      .then((r) => r.json()).then((s) => setGoogle(!!s?.external?.google)).catch(() => undefined);
  }, []);
  return google;
}

/**
 * Google first: most people sign in with their Google Workspace account. Then a divider before email and password.
 * On /signup (`signup`) the callback brings a new Google account back to name its company; anywhere else the flag is
 * cleared, so a later plain sign-in never lands on the create-company form.
 */
export function GoogleSignIn({ signup, divider = 'or sign in with email' }: { signup?: boolean; divider?: string }) {
  const google = useGoogleEnabled();
  const [error, setError] = React.useState<string | null>(null);
  if (!google) return null;
  const withGoogle = () => {
    setError(null);
    if (signup) signupIntent.set(planChoiceFrom(new URLSearchParams(window.location.search)));
    else signupIntent.clear();
    authService.signInWithGoogle().catch((e) => { signupIntent.clear(); setError(errorMessage(e)); });
  };
  return (
    <div className="mb-6">
      <Button type="button" variant="outline" size="lg" className="w-full" onClick={withGoogle}><GoogleG />Continue with Google</Button>
      {error && <p role="alert" className="mt-3 text-fine text-destructive">{error}</p>}
      <div className="mt-6 flex items-center gap-3 text-fine text-muted-foreground"><span className="h-px flex-1 bg-border" />{divider}<span className="h-px flex-1 bg-border" /></div>
    </div>
  );
}

/** A one-time sign-in link by email, for people without a password at hand. */
export function EmailLinkSignIn() {
  const magic = useMagicLink();
  const [mode, setMode] = React.useState<'idle' | 'email' | 'sent'>('idle');
  const [email, setEmail] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const sendLink = (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    magic.mutate(email.trim(), { onSuccess: () => setMode('sent'), onError: (e) => setError(errorMessage(e)) });
  };

  return (
    <div className="mt-4 space-y-3">
      {mode === 'idle' && <Button type="button" variant="ghost" className="w-full text-primary" onClick={() => setMode('email')}><Mail className="h-4 w-4" />Email me a sign-in link</Button>}
      {mode === 'email' && (
        <form onSubmit={sendLink} className="space-y-3 pt-2">
          <Field label="Work email" htmlFor="link-email"><Input id="link-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Button type="submit" variant="outline" className="w-full" disabled={magic.isPending}>{magic.isPending && <Spinner />}Send link</Button>
        </form>
      )}
      {mode === 'sent' && <p role="status" className="rounded-md bg-muted px-4 py-3 text-caption">If {email} has a JantaHR account, a sign-in link is on its way. It works once and expires in an hour.</p>}
      {error && <p role="alert" className="text-fine text-destructive">{error}</p>}
    </div>
  );
}
