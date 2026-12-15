import { router } from 'expo-router';
import { RECORDS_ON_WEB } from './config';

/** Leave a form: back to where it was opened from, or to `fallback` when it was opened directly (a link). */
export const closeForm = (fallback: string) => (router.canGoBack() ? router.back() : router.replace(fallback as never));

/**
 * Modules the company switched off (web: Settings > Modules), as last read from /billing/entitlements. Kept outside
 * React so push-notification taps, which arrive before any screen renders, can check it too.
 */
let switchedOff: readonly string[] = [];
export const setSwitchedOff = (off: readonly string[] | undefined) => { switchedOff = off ?? []; };
const MODULE_OF: Record<string, string> = { '/attendance': 'attendance', '/payslips': 'payroll', '/expenses': 'expenses', '/goals': 'performance' };

/** Web links in notifications that have a screen in the app (null when that screen's module is switched off). */
export function screenFor(link: string | null): string | null {
  const to = rawScreenFor(link);
  return to && MODULE_OF[to] && switchedOff.includes(MODULE_OF[to]) ? null : to;
}

function rawScreenFor(link: string | null): string | null {
  if (!link) return null;
  if (link.startsWith('/approvals')) return '/approvals';
  if (link.startsWith('/me/leave') || link.startsWith('/leave')) return '/leave';
  if (link.startsWith('/me/attendance') || link.startsWith('/attendance')) return '/attendance';
  if (link.startsWith('/me/payslips') || link.startsWith('/payroll/payslips')) return RECORDS_ON_WEB ? null : '/payslips';
  if (link.startsWith('/me/expenses') || link.startsWith('/expenses')) return '/expenses';
  if (link.startsWith('/me/policies') || link.startsWith('/policies')) return '/policies';
  if (link.startsWith('/me/performance')) return '/goals';
  return null;
}
