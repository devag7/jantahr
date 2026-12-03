import { HUE, leaveHue } from '@/lib/hues';
import { cn } from '@/lib/utils';

/** A leave type's name with its identity dot (the same hue as its balance card and in the Android app). */
export function LeaveKind({ name, className }: { name: string; className?: string }) {
  return <span className={cn('inline-flex items-center gap-2', className)}><span className={cn('h-2 w-2 shrink-0 rounded-full', HUE[leaveHue(name)].fill)} aria-hidden />{name}</span>;
}
