import Link from 'next/link';
import { BrandMark } from '@/components/auth/brand-mark';
import { MarketingNavLinks } from '@/components/marketing/marketing-nav-links';

/**
 * Marketing chrome: one floating bar, frosted with a hairline and fully rounded, inset 12px from the top and sides
 * and pinned there. Brand, the site links, and the one primary action. `title` names the page for screen readers.
 */
export function MarketingNav({ title }: { title?: string }) {
  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-4">
      <nav aria-label="Site" className="frosted mx-auto flex h-14 max-w-[1120px] items-center gap-2 rounded-full border pl-5 pr-2">
        <Link href="/" className="flex h-11 shrink-0 items-center"><BrandMark compact className="sm:hidden" /><BrandMark className="hidden sm:inline-flex" /><span className="sr-only">JantaHR home{title ? `, ${title}` : ''}</span></Link>
        <MarketingNavLinks />
        <Link href="/signup" className="inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-full bg-primary px-4 text-caption font-semibold text-primary-foreground transition-transform active:scale-[0.95] sm:px-5">Start free trial</Link>
      </nav>
    </header>
  );
}
