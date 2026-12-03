import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { initials } from '@/lib/format';
import { HUE, personHue } from '@/lib/hues';
import { cn } from '@/lib/utils';

/** Initials on a calm per-person hue (the same person gets the same colour on web and in the Android app). */
export function UserAvatar({ name, className }: { name: string; className?: string }) {
  const h = HUE[personHue(name)];
  // an opaque card base under the 10% tint, so the avatar reads the same on the blue Home banner as on a card
  return <Avatar className={cn('h-8 w-8 bg-card', className)}><AvatarFallback className={cn('text-fine font-semibold', h.soft, h.text)}>{initials(name)}</AvatarFallback></Avatar>;
}
