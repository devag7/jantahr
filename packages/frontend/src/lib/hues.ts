/**
 * Identity hues (docs/design-system.md "Identity hues"): one fixed hue per leave kind, per module shortcut and per
 * person, the same rules as the Android app (`packages/mobile/src/ui/theme.ts`), so a balance or a face is recognised
 * by colour on both. Marks only: icons, dots, bars and initials avatars; text in a hue only at 21px and up.
 */
export type Hue = 'cobalt' | 'rose' | 'emerald' | 'violet' | 'teal' | 'amber';

/** Class names written out in full so Tailwind keeps them. `soft` is the 10% tint behind an icon or initials. */
export const HUE: Record<Hue, { text: string; soft: string; fill: string }> = {
  cobalt: { text: 'text-hue-cobalt', soft: 'bg-hue-cobalt/10', fill: 'bg-hue-cobalt' },
  rose: { text: 'text-hue-rose', soft: 'bg-hue-rose/10', fill: 'bg-hue-rose' },
  emerald: { text: 'text-hue-emerald', soft: 'bg-hue-emerald/10', fill: 'bg-hue-emerald' },
  violet: { text: 'text-hue-violet', soft: 'bg-hue-violet/10', fill: 'bg-hue-violet' },
  teal: { text: 'text-hue-teal', soft: 'bg-hue-teal/10', fill: 'bg-hue-teal' },
  amber: { text: 'text-hue-amber', soft: 'bg-hue-amber/10', fill: 'bg-hue-amber' },
};

/** Leave kinds keep one hue each (Android `leaveHue`). */
export function leaveHue(name: string): Hue {
  const n = name.toLowerCase();
  if (/casual/.test(n)) return 'cobalt';
  if (/sick|medical/.test(n)) return 'rose';
  if (/privilege|earned|annual/.test(n)) return 'emerald';
  if (/comp|compensat/.test(n)) return 'violet';
  if (/maternity|paternity|parent/.test(n)) return 'teal';
  return 'amber';
}

const PEOPLE: Hue[] = ['cobalt', 'emerald', 'amber', 'violet', 'rose', 'teal'];
/** A calm, stable hue per person for initials avatars (Android `personHue`: same name, same colour). */
export function personHue(name: string): Hue {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PEOPLE[h % PEOPLE.length];
}
