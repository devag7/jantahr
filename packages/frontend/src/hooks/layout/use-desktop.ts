'use client';
import * as React from 'react';

const QUERY = '(min-width: 834px)';
const subscribe = (cb: () => void) => { const m = window.matchMedia(QUERY); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); };

/**
 * True from 834px, where the app shows the sidebar and top bar instead of the phone bars (docs/design-system.md
 * rule 12). The shell mounts one set or the other, so live subscriptions (notifications) are not doubled.
 */
export function useDesktop() {
  return React.useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
}
