import Link from 'next/link';

/** The marketing pages' pill link: primary (filled), outline, or outline on a dark tile. */
export function Pill({ href, children, variant = 'primary' }: { href: string; children: React.ReactNode; variant?: 'primary' | 'outline' | 'on-dark' }) {
  const style = variant === 'primary' ? 'bg-primary text-primary-foreground' : variant === 'outline' ? 'border border-primary text-primary' : 'border border-primary-on-dark text-primary-on-dark';
  return <Link href={href} className={`inline-flex h-11 items-center whitespace-nowrap rounded-full px-[22px] text-body transition-transform active:scale-[0.95] ${style}`}>{children}</Link>;
}
