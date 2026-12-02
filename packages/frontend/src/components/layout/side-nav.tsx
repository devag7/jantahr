'use client';
import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BarChart3, Building2, ChevronDown, Home, Lock, PanelLeftClose, PanelLeftOpen, Settings, UserRound, Users, UsersRound, Wallet, type LucideIcon } from 'lucide-react';
import { BrandMark } from '@/components/auth/brand-mark';
import { isNavActive, locate, navFor } from '@/components/layout/nav.constants';
import { useAuth } from '@/hooks/auth/use-auth';
import { useEntitlements } from '@/hooks/billing/use-billing';
import { cn } from '@/lib/utils';
import type { FeatureKey } from '@/types/billing';

export const SECTION_ICON: Record<string, LucideIcon> = {
  home: Home, me: UserRound, company: Building2, team: Users, people: UsersRound, payroll: Wallet, insights: BarChart3, admin: Settings,
};

export type SidebarMode = 'full' | 'rail';
const KEY = 'jh-sidebar';

/** The sidebar's width mode: what the person last chose, else a rail on narrow desktops (834 to 1279px), where wide tables need the room. */
export function useSidebarMode(): [SidebarMode, (m: SidebarMode) => void] {
  const [mode, setMode] = React.useState<SidebarMode>('full');
  React.useEffect(() => {
    const saved = window.localStorage.getItem(KEY);
    setMode(saved === 'rail' || saved === 'full' ? saved : window.innerWidth < 1280 ? 'rail' : 'full');
  }, []);
  const set = React.useCallback((m: SidebarMode) => { setMode(m); window.localStorage.setItem(KEY, m); }, []);
  return [mode, set];
}

/**
 * Desktop navigation (834px and wider, docs/design-system.md rule 12): a left sidebar with every section the viewer
 * may open, each with its icon. The current section opens to list its pages; a section the viewer opens by hand
 * stays open too. Collapses to a 72px icon rail, where the top bar shows the current section's pages instead.
 */
export function SideNav({ mode, onModeChange }: { mode: SidebarMode; onModeChange: (m: SidebarMode) => void }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const ent = useEntitlements();
  const sections = navFor(user);
  const hrefs = sections.flatMap((s) => s.items.map((i) => i.href));
  const { section: current } = locate(pathname, user);
  const [open, setOpen] = React.useState<Record<string, boolean>>({});
  const rail = mode === 'rail';
  const locked = (feature?: FeatureKey) => !!feature && !!ent.data && !ent.data.features.includes(feature) && !ent.data.readOnlyFeatures.includes(feature);

  return (
    <aside aria-label="Sections" className={cn('no-print sticky top-0 hidden h-[100dvh] shrink-0 flex-col border-r bg-card min-[834px]:flex', rail ? 'w-[72px]' : 'w-[248px]')}>
      <div className={cn('flex h-topbar shrink-0 items-center', rail ? 'justify-center' : 'px-5')}>
        <Link href="/dashboard" className="flex items-center"><span aria-hidden className="contents"><BrandMark compact={rail} /></span><span className="sr-only">JantaHR home</span></Link>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-2 [scrollbar-width:thin]">
        <ul className="space-y-0.5">
          {sections.map((s) => {
            const Icon = SECTION_ICON[s.key] ?? Home;
            const here = current?.key === s.key;
            const single = s.items.length === 1;
            const expanded = !rail && !single && (open[s.key] ?? here);
            const row = cn('flex w-full items-center gap-3 rounded-md text-caption transition-colors',
              rail ? 'h-11 justify-center' : 'h-10 px-3',
              here ? 'bg-muted font-semibold text-foreground' : 'text-secondary-foreground hover:bg-muted/70 hover:text-foreground');
            return (
              <li key={s.key} data-tour={`nav-${s.key}`}>
                {rail || single ? (
                  <Link href={s.items[0].href} aria-current={here ? 'true' : undefined} title={rail ? s.label : undefined} className={row}>
                    <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                    {rail ? <span className="sr-only">{s.label}</span> : <span className="truncate">{s.label}</span>}
                  </Link>
                ) : (
                  <button type="button" aria-expanded={expanded} onClick={() => setOpen((o) => ({ ...o, [s.key]: !expanded }))} className={row}>
                    <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                    <span className="flex-1 truncate text-left">{s.label}</span>
                    <ChevronDown className={cn('h-4 w-4 shrink-0 opacity-60 transition-transform motion-reduce:transition-none', expanded && 'rotate-180')} aria-hidden />
                  </button>
                )}
                {expanded && (
                  <ul className="mb-1 mt-0.5 space-y-0.5" data-tour={here ? 'subnav' : undefined}>
                    {s.items.map((i) => {
                      const active = isNavActive(pathname, i.href, hrefs);
                      return (
                        <li key={i.href}>
                          <Link href={i.href} aria-current={active ? 'page' : undefined}
                            className={cn('flex h-9 items-center gap-2 rounded-md pl-[42px] pr-3 text-caption transition-colors',
                              active ? 'bg-primary/10 font-semibold text-primary' : 'text-secondary-foreground hover:bg-muted/70 hover:text-foreground')}>
                            <span className="truncate">{i.label}</span>{locked(i.feature) && <Lock className="h-3 w-3 shrink-0 opacity-60" aria-label="Not in your plan" />}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      <div className={cn('shrink-0 border-t p-3', rail && 'flex justify-center')}>
        <button type="button" onClick={() => onModeChange(rail ? 'full' : 'rail')} aria-label={rail ? 'Expand the sidebar' : 'Collapse the sidebar'} title={rail ? 'Expand' : undefined}
          className={cn('flex h-10 items-center gap-3 rounded-md text-caption text-secondary-foreground transition-colors hover:bg-muted/70 hover:text-foreground', rail ? 'w-11 justify-center' : 'w-full px-3')}>
          {rail ? <PanelLeftOpen className="h-[18px] w-[18px]" aria-hidden /> : <><PanelLeftClose className="h-[18px] w-[18px]" aria-hidden />Collapse</>}
        </button>
      </div>
    </aside>
  );
}
