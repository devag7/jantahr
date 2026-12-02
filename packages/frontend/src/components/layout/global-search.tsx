'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Search } from 'lucide-react';
import { UserAvatar } from '@/components/common/user-avatar';
import { navFor } from '@/components/layout/nav.constants';
import { useAuth } from '@/hooks/auth/use-auth';
import { useDirectory } from '@/hooks/employees/use-employees';
import { isBackOffice } from '@/lib/permissions';
import { cn } from '@/lib/utils';

type Result = { kind: 'page'; href: string; label: string; section: string } | { kind: 'person'; id: string; fullName: string; employeeCode: string; detail: string };

/**
 * Search for people and pages (⌘K). Pages match from the first letter, from the navigation the viewer may open;
 * people match from two letters, from the directory. `tone` is 'dark' on the black phone bar, 'light' on the desktop
 * top bar. Reference `search-input`: pill, 44px, 17px text.
 */
export function GlobalSearch({ autoFocus, onDone, tone = 'dark' }: { autoFocus?: boolean; onDone?: () => void; tone?: 'dark' | 'light' }) {
  const router = useRouter();
  const { role, user } = useAuth();
  const [value, setValue] = React.useState('');
  const [term, setTerm] = React.useState('');
  const [active, setActive] = React.useState(0);
  React.useEffect(() => { const t = setTimeout(() => setTerm(value.trim()), 200); return () => clearTimeout(t); }, [value]);
  const q = useDirectory(term.length >= 2 ? term : undefined);
  const needle = value.trim().toLowerCase();

  const pages: Result[] = needle
    ? navFor(user).flatMap((s) => s.items.map((i) => ({ kind: 'page' as const, href: i.href, label: i.label, section: s.label })))
      .filter((p) => p.label.toLowerCase().includes(needle) || p.section.toLowerCase().includes(needle)).slice(0, 5)
    : [];
  const people: Result[] = term.length >= 2 ? (q.data ?? []).slice(0, 6).map((r) => ({ kind: 'person' as const, id: r.id, fullName: r.fullName, employeeCode: r.employeeCode, detail: [r.designation, r.department].filter(Boolean).join(', ') })) : [];
  const results = [...pages, ...people];
  const light = tone === 'light';

  const go = (i: number) => {
    const r = results[i];
    if (!r) return;
    onDone?.();
    if (r.kind === 'page') router.push(r.href);
    else router.push(isBackOffice(role) ? `/hr/employees/${r.id}` : `/directory?q=${encodeURIComponent(r.fullName)}`);
  };

  const row = (on: boolean) => cn('flex w-full items-center gap-3 rounded-md px-4 py-2 text-left', light ? 'text-foreground' : 'text-white', on && (light ? 'bg-muted' : 'bg-white/10'));
  const muted = light ? 'text-muted-foreground' : 'text-white/60';

  return (
    <div>
      <div className="relative">
        <Search className={cn('pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2', muted)} aria-hidden />
        <input
          value={value} autoFocus={autoFocus} role="combobox" aria-expanded={results.length > 0} aria-controls="global-search-results" aria-label="Search people and pages"
          placeholder="Search people or pages"
          onChange={(e) => { setValue(e.target.value); setActive(0); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
            else if (e.key === 'Enter') { e.preventDefault(); if (results.length) go(active); else if (value.trim()) { onDone?.(); router.push(`/directory?q=${encodeURIComponent(value.trim())}`); } }
          }}
          className={cn('h-11 w-full rounded-full border pl-11 pr-5 text-body focus:border-primary focus:outline-none',
            light ? 'border-input bg-card text-foreground placeholder:text-muted-foreground' : 'border-white/20 bg-white/10 text-white placeholder:text-white/50')}
        />
      </div>
      {needle.length > 0 && (
        <ul id="global-search-results" role="listbox" aria-label="Search results" className="mt-3">
          {pages.length > 0 && <li role="presentation" className={cn('px-4 pb-1 pt-2 text-fine font-semibold', muted)}>Pages</li>}
          {pages.map((r, i) => r.kind === 'page' && (
            <li key={r.href} role="option" aria-selected={i === active}>
              <button type="button" onMouseEnter={() => setActive(i)} onClick={() => go(i)} className={row(i === active)}>
                <ArrowRight className={cn('h-4 w-4 shrink-0', muted)} aria-hidden />
                <span className="min-w-0 truncate text-caption"><span className="font-semibold">{r.label}</span> <span className={muted}>in {r.section}</span></span>
              </button>
            </li>
          ))}
          {term.length >= 2 && <li role="presentation" className={cn('px-4 pb-1 pt-3 text-fine font-semibold', muted)}>People</li>}
          {term.length >= 2 && people.length === 0 && <li role="presentation" className={cn('px-4 py-2 text-caption', muted)}>{q.isFetching ? 'Searching' : 'No employees found'}</li>}
          {people.map((r, j) => {
            const i = pages.length + j;
            return r.kind === 'person' && (
              <li key={r.id} role="option" aria-selected={i === active}>
                <button type="button" onMouseEnter={() => setActive(i)} onClick={() => go(i)} className={row(i === active)}>
                  <UserAvatar name={r.fullName} className="h-8 w-8" />
                  <span className="min-w-0"><span className="block truncate text-caption font-semibold">{r.fullName} <span className={cn('font-normal', muted)}>{r.employeeCode}</span></span><span className={cn('block truncate text-fine', muted)}>{r.detail}</span></span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
