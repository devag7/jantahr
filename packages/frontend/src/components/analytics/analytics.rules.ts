/**
 * Which pages Google Analytics may see, and the visitor's stored answer. No imports: the component and the tests
 * both load it.
 */

/** Sign-in and sign-up count as public: they are where the site leads. Links that carry tokens (reset, callback) do not. */
const MEASURED_AUTH = ['/login', '/signup'];

/**
 * The public site only (`publicPaths` is PUBLIC_PAGES). Inside the app (employee records, payroll) nothing is sent,
 * even after a visitor allowed it on the home page.
 */
export const isMeasuredPage = (path: string, publicPaths: readonly string[]) => {
  const p = path.replace(/\/+$/, '') || '/';
  return publicPaths.includes(p) || MEASURED_AUTH.includes(p);
};

export type AnalyticsChoice = 'granted' | 'denied';
export const asChoice = (v: unknown): AnalyticsChoice | null => (v === 'granted' || v === 'denied' ? v : null);

/** The campaign tags our own links carry (utm_source=linkedin and so on); every other query parameter is dropped. */
const CAMPAIGN_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

/**
 * Only the utm_* parameters of a query string, as "?utm_source=..." or "". They name where a visit came from (our
 * outreach links), never who the visitor is; anything else in the address, such as a next= path, stays out.
 */
export function campaignQuery(search: string): string {
  const from = new URLSearchParams(search);
  const kept = new URLSearchParams();
  for (const k of CAMPAIGN_KEYS) {
    const v = from.get(k)?.trim();
    if (v && v.length <= 100) kept.set(k, v);
  }
  const q = kept.toString();
  return q ? `?${q}` : '';
}

/**
 * The page view Vercel Web Analytics may record (cookieless, see the privacy notice): the address without its
 * fragment or query string, except the campaign tags, on a public page, outside the installed app. null drops the
 * event, so nothing from inside the app (employee records, payroll) is ever sent.
 */
export function vercelPageUrl(url: string, publicPaths: readonly string[], installed: boolean): string | null {
  if (installed) return null;
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  if (!isMeasuredPage(u.pathname, publicPaths)) return null;
  return `${u.origin}${u.pathname}${campaignQuery(u.search)}`;
}

/** Where the tab keeps the campaign tags of the link that first brought the visitor (sessionStorage, this tab only). */
export const FIRST_CAMPAIGN_KEY = 'jh-first-campaign';

/**
 * First link wins: the tags to keep for this tab ("utm_source=linkedin&..."), or null when there is nothing new to
 * write (an earlier link's tags are already kept, or this address carries none). The contact form sends them with a
 * message, so a lead says which outreach link it came from without any analytics account.
 */
export function firstCampaign(stored: string | null, search: string): string | null {
  if (stored && campaignQuery(stored)) return null;
  const q = campaignQuery(search);
  return q ? q.slice(1) : null;
}
