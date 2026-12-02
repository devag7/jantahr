'use client';
import * as React from 'react';
import { usePathname } from 'next/navigation';
import { Search } from 'lucide-react';
import { GlobalSearch } from '@/components/layout/global-search';
import { NotificationBell } from '@/components/layout/notification-bell';
import type { SidebarMode } from '@/components/layout/side-nav';
import { SectionPages } from '@/components/layout/sub-nav';
import { UserMenu } from '@/components/layout/user-menu';
import { cn } from '@/lib/utils';

/**
 * Desktop top bar (834px and wider): frosted Parchment, 56px, pinned. On the left the current section's pages when
 * the sidebar is a rail (the full sidebar lists them itself); in the middle a search field for people and pages (⌘K), which opens a results panel
 * under it; on the right notifications and the account menu.
 */
export function TopBar({ mode }: { mode: SidebarMode }) {
  const pathname = usePathname();
  const [searching, setSearching] = React.useState(false);
  const panel = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearching((s) => !s); }
      if (e.key === 'Escape') setSearching(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  React.useEffect(() => { setSearching(false); }, [pathname]);
  React.useEffect(() => {
    if (!searching) return;
    const onDown = (e: PointerEvent) => { if (panel.current && !panel.current.contains(e.target as Node)) setSearching(false); };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [searching]);

  return (
    <header className="no-print frosted sticky top-0 z-30 border-b">
      <div className="mx-auto flex h-topbar max-w-[1440px] items-center gap-4 px-6">
        <div className="flex min-w-0 flex-1 items-center">
          {mode === 'rail' && <SectionPages />}
        </div>

        <div ref={panel} className={cn('relative shrink-0', mode === 'rail' ? 'w-[min(18rem,32vw)]' : 'w-[min(28rem,42vw)]')}>
          {searching ? (
            <div className="absolute inset-x-0 top-1/2 -translate-y-[22px] frosted rounded-lg border p-2">
              <GlobalSearch tone="light" autoFocus onDone={() => setSearching(false)} />
            </div>
          ) : (
            <button type="button" onClick={() => setSearching(true)} data-tour="search" aria-label="Search people and pages (⌘K)"
              className="flex h-10 w-full items-center gap-3 rounded-full border border-input bg-card px-4 text-left text-caption text-muted-foreground transition-colors hover:border-foreground/30">
              <Search className="h-4 w-4 shrink-0" aria-hidden />
              <span className="flex-1 truncate">Search people or pages</span>
              <kbd className="hidden rounded-xs border px-1.5 text-micro text-muted-foreground lg:inline">⌘K</kbd>
            </button>
          )}
        </div>

        <div className="flex flex-1 items-center justify-end gap-1">
          <span data-tour="notifications" className="inline-flex"><NotificationBell tone="light" /></span>
          <span data-tour="account" className="inline-flex"><UserMenu /></span>
        </div>
      </div>
    </header>
  );
}
