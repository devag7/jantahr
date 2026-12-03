'use client';
import Link from 'next/link';
import { CalendarPlus, Clock, FilePenLine, HelpCircle, Receipt, Wallet, type LucideIcon } from 'lucide-react';
import { useModuleOn } from '@/hooks/billing/use-module';
import type { FeatureKey } from '@/types/billing';
import { HUE, type Hue } from '@/lib/hues';
import { cn } from '@/lib/utils';

// hues match the Android app's Home shortcuts (leave cobalt, attendance violet, payslips emerald, expenses amber)
const LINKS: { label: string; href: string; icon: LucideIcon; hue: Hue; feature?: FeatureKey }[] = [
  { label: 'Apply leave', href: '/me/leave', icon: CalendarPlus, hue: 'cobalt' },
  { label: 'Attendance', href: '/me/attendance', icon: Clock, hue: 'violet', feature: 'attendance' },
  { label: 'Payslips', href: '/me/payslips', icon: Wallet, hue: 'emerald', feature: 'payroll' },
  { label: 'IT declaration', href: '/me/tax', icon: FilePenLine, hue: 'teal', feature: 'payroll' },
  { label: 'Claim expense', href: '/me/expenses', icon: Receipt, hue: 'amber', feature: 'expenses' },
  { label: 'Raise a ticket', href: '/me/helpdesk', icon: HelpCircle, hue: 'rose', feature: 'helpdesk' },
];

/** Shortcuts under the Home banner: icon in a circle of its identity hue, label under it. Six across from 640px, three on phones. */
export function QuickLinks() {
  const on = useModuleOn();
  const links = LINKS.filter((l) => !l.feature || on(l.feature));
  return (
    <nav aria-label="Quick access" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
      {links.map((l) => (
        <Link key={l.href} href={l.href} className="group flex flex-col items-center gap-2 rounded-lg border bg-card px-2 py-4 text-center text-caption font-semibold transition-[transform,border-color] hover:border-primary/40 active:scale-[0.97]">
          <span className={cn('flex h-11 w-11 items-center justify-center rounded-full transition-transform duration-200 ease-out group-hover:scale-105 motion-reduce:transition-none', HUE[l.hue].soft, HUE[l.hue].text)}><l.icon className="h-5 w-5" aria-hidden /></span>{l.label}
        </Link>
      ))}
    </nav>
  );
}
