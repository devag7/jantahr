'use client';
import { UserAvatar } from '@/components/common/user-avatar';
import { useAuth } from '@/hooks/auth/use-auth';
import { formatDate } from '@/lib/format';

/**
 * The Home banner: the one committed use of Action Blue as a surface in the web app (docs/PRODUCT.md principle 2,
 * the same place the Android app puts its cobalt hero). Greeting, role line and today's date, with the viewer's
 * initials. White text on #0066cc is 5.6:1; in dark mode the fill is the darker primary so the text stays above 4.5:1.
 */
export function HomeHero() {
  const { user } = useAuth();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const e = user?.employee;
  const name = e?.fullName ?? user?.email ?? '';
  const line = [e?.designation?.name, e?.department?.name, e?.employeeCode].filter(Boolean).join(' · ');
  return (
    <section aria-label="Welcome" className="mb-6 flex items-center gap-5 overflow-hidden rounded-lg bg-[#0066cc] px-6 py-7 text-white sm:px-8 sm:py-9 dark:bg-[#0058b0]">
      <UserAvatar name={name} className="hidden h-16 w-16 shrink-0 border-2 border-white/30 text-tagline sm:flex" />
      <div className="min-w-0">
        <p className="text-caption text-white/80">{formatDate(new Date().toISOString())}</p>
        <h1 className="mt-1 text-[28px] font-semibold leading-tight sm:text-title">{greeting}, {e?.firstName ?? 'there'}</h1>
        {line && <p className="mt-1 truncate text-caption text-white/85">{line}</p>}
      </div>
    </section>
  );
}
