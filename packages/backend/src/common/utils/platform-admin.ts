import { AuthSession, AuthUser } from '../types';

/** The PLATFORM_ADMIN_EMAILS setting as a list of lower-case addresses. */
export function platformAdminEmails(raw: string | undefined): string[] {
  return (raw || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
}

/**
 * Platform operators see every tenant, so the check must not trust an address HR can edit. It uses the email in the
 * verified sign-in token (Supabase), and the JantaHR account's email must match it too: an HR admin who renames an
 * account to an operator's address gets neither.
 */
export function isPlatformAdmin(raw: string | undefined, user: AuthUser | undefined, session: AuthSession | undefined): boolean {
  const verified = session?.email?.trim().toLowerCase();
  if (!verified || !user?.email) return false;
  return platformAdminEmails(raw).includes(verified) && user.email.trim().toLowerCase() === verified;
}
