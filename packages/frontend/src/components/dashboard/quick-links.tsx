import Link from 'next/link';
import { CalendarPlus, Clock, FilePenLine, HelpCircle, Receipt, Wallet, type LucideIcon } from 'lucide-react';

const LINKS: { label: string; href: string; icon: LucideIcon }[] = [
  { label: 'Apply leave', href: '/me/leave', icon: CalendarPlus },
  { label: 'Attendance', href: '/me/attendance', icon: Clock },
  { label: 'Payslips', href: '/me/payslips', icon: Wallet },
  { label: 'IT declaration', href: '/me/tax', icon: FilePenLine },
  { label: 'Claim expense', href: '/me/expenses', icon: Receipt },
  { label: 'Raise a ticket', href: '/me/helpdesk', icon: HelpCircle },
];

/** Shortcuts under the Home banner: icon in a tinted circle, label under it. Six across from 640px, three on phones. */
export function QuickLinks() {
  return (
    <nav aria-label="Quick access" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} className="group flex flex-col items-center gap-2 rounded-lg border bg-card px-2 py-4 text-center text-caption font-semibold transition-[transform,border-color] hover:border-primary/40 active:scale-[0.97]">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><l.icon className="h-5 w-5" aria-hidden /></span>{l.label}
        </Link>
      ))}
    </nav>
  );
}
