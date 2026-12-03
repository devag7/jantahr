import { API_BASE_URL } from '@/lib/constants';
import { SITE_URL } from '@/lib/site';
import { parseStatus, type StatusReport } from './status.rules';

/** Where the server reaches the API: NEXT_PUBLIC_API_URL when absolute, else the site's own /api route. */
export const statusUrl = () => `${/^https?:\/\//.test(API_BASE_URL) ? API_BASE_URL : `${SITE_URL}${API_BASE_URL}`}`.replace(/\/+$/, '') + '/status';

/**
 * Read on the server with a one-minute cache, so crawlers and the Markdown version see the figures. A failure renders
 * as "unavailable" for that minute; it is never cached as a working state.
 */
export async function fetchStatus(): Promise<StatusReport | null> {
  try {
    const res = await fetch(statusUrl(), { next: { revalidate: 60 }, signal: AbortSignal.timeout(8000), headers: { accept: 'application/json' } });
    if (!res.ok) return null;
    return parseStatus(await res.json());
  } catch {
    return null;
  }
}

