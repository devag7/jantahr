import type { DemoClip } from '@/components/marketing/demo-video.constants';
import { cn } from '@/lib/utils';

/**
 * A product video that costs a page nothing until it is played: only the small poster loads, nothing autoplays (so
 * sound starts only after the visitor presses play), captions are on by default, and the 16:9 box is reserved up front.
 */
export function DemoVideo({ clip, className }: { clip: DemoClip; className?: string }) {
  return (
    <video className={cn('aspect-video w-full rounded-xl border bg-card shadow-sm', className)} controls playsInline preload="none" width={1280} height={720} poster={clip.poster} aria-label={clip.label}>
      <source src={clip.src} type="video/mp4" />
      <track kind="captions" src={clip.captions} srcLang="en" label="English" default />
    </video>
  );
}
