'use client';
import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Search, X } from 'lucide-react';
import { BrandMark } from '@/components/auth/brand-mark';
import { GlobalSearch } from '@/components/layout/global-search';
import { NotificationBell } from '@/components/layout/notification-bell';
import { UserMenu } from '@/components/layout/user-menu';

/**
 * Phone bar (below 834px; the desktop shell has the sidebar and top bar instead): black, 44px, with the brand, search,
 * notifications and account, each a 44px target (rule 11). Sections live in the tab bar and the menu behind it.
 */
export function GlobalNav() {
  const pathname = usePathname();
  const [searching, setSearching] = React.useState(false);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearching((s) => !s); }
      if (e.key === 'Escape') setSearching(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  React.useEffect(() => { setSearching(false); }, [pathname]);

  return (
    <>
      <nav aria-label="Sections" className="no-print sticky top-0 z-40 bg-nav pt-[env(safe-area-inset-top)] text-nav-foreground">
        <div className="mx-auto flex h-nav max-w-[1440px] items-center gap-6 px-4 lg:px-6">
          <Link href="/dashboard" className="-ml-2 flex h-11 min-w-11 shrink-0 items-center px-2"><span aria-hidden className="contents"><BrandMark light compact /></span><span className="sr-only">JantaHR home</span></Link>


          <div className="ml-auto flex items-center gap-1">
            <button onClick={() => setSearching((s) => !s)} aria-label="Search employees (⌘K)" aria-expanded={searching} data-tour="search"
              className="flex h-11 w-11 items-center justify-center rounded-sm text-white/80 hover:text-white">{searching ? <X className="h-[17px] w-[17px]" /> : <Search className="h-[17px] w-[17px]" />}</button>
            <span data-tour="notifications" className="inline-flex"><NotificationBell /></span>
            <span data-tour="account" className="inline-flex"><UserMenu /></span>
          </div>
        </div>
      </nav>
      {searching && (
        <div className="fixed inset-x-0 top-[calc(theme(spacing.nav)+env(safe-area-inset-top))] z-30 border-b border-white/10 bg-nav/95 pb-8 pt-4 backdrop-blur-xl">
          <div className="mx-auto max-w-2xl px-4"><GlobalSearch autoFocus onDone={() => setSearching(false)} /></div>
        </div>
      )}
    </>
  );
}
