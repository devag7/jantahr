'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Lock } from 'lucide-react';
import { isNavActive, locate, navFor } from '@/components/layout/nav.constants';
import { useAuth } from '@/hooks/auth/use-auth';
import { useEntitlements } from '@/hooks/billing/use-billing';
import { cn } from '@/lib/utils';

/** The current section's pages as pills: in the phone sub-nav, and in the desktop top bar when the sidebar is a rail. */
export function SectionPages({ className }: { className?: string }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const ent = useEntitlements();
  const { section } = locate(pathname, user);
  if (!section || section.items.length < 2) return null;
  const hrefs = navFor(user).flatMap((s) => s.items.map((i) => i.href));
  return (
    // py: the scroll area must hold each page's 44px tap area (`hit`), or it clips it
    <nav aria-label={section.label} data-tour="subnav" className={cn('-mx-1 flex min-w-0 items-center gap-1 overflow-x-auto py-[5px] [scrollbar-width:none]', className)}>
      {section.items.map((i) => {
        const active = isNavActive(pathname, i.href, hrefs);
        const locked = !!i.feature && ent.data && !ent.data.features.includes(i.feature) && !ent.data.readOnlyFeatures.includes(i.feature);
        return (
          <Link key={i.href} href={i.href} aria-current={active ? 'page' : undefined}
            className={cn('hit inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-caption transition-colors',
              active ? 'border border-border bg-card font-semibold text-foreground' : 'border border-transparent text-foreground/80 hover:text-foreground')}>
            {i.label}{locked && <Lock className="h-3 w-3 opacity-60" aria-label="Not in your plan" />}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Phone sub-nav (below 834px): Parchment at 80% with backdrop blur, 52px; section name, then its pages as pills.
 * It scrolls away with the page so the screen keeps the room between the two bars. Desktop pages live in the sidebar.
 */
export function SubNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { section } = locate(pathname, user);
  if (!section || section.items.length < 2) return <div className="h-2" aria-hidden />;
  return (
    <div className="no-print frosted z-30 border-b">
      <div className="mx-auto flex h-subnav max-w-[1440px] items-center gap-6 px-4">
        <p className="hidden shrink-0 text-tagline font-semibold sm:block">{section.label}</p>
        <SectionPages className="flex-1 justify-start sm:justify-end" />
      </div>
    </div>
  );
}
