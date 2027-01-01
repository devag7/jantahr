import { PUBLIC_PAGES } from '@/lib/site/site';
import { RELATED } from '@/components/marketing/related.constants';
import type { SolutionCta } from '@/components/marketing/solution-page';

/** The "Related pages" links for a landing page, labelled with each page's title from PUBLIC_PAGES. */
export const relatedFor = (path: string): SolutionCta[] =>
  (RELATED[path] ?? []).flatMap((href) => { const p = PUBLIC_PAGES.find((x) => x.path === href); return p ? [{ href, label: p.title }] : []; });
