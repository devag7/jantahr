import { AppState, Appearance, Platform } from 'react-native';
import { setStatusBarStyle, type StatusBarStyle } from 'expo-status-bar';

/**
 * Status bar icons: dark on light screens, light on dark ones, unless a screen asks for something else while it is
 * showing (Home wants light icons over its cobalt header). When the phone switches between light and dark while the
 * app is open, Android rebuilds the window with the theme's default icons and nothing asks again (the emulator
 * journey showed dark icons on dark screens), so the right style is applied again after a theme change and whenever
 * the app comes back to the front.
 */
let override: StatusBarStyle | null = null;

const base = (): StatusBarStyle => (Appearance.getColorScheme() === 'dark' ? 'light' : 'dark');
const apply = () => setStatusBarStyle(override ?? base());

/** A screen asks for its own style on focus, and passes null on blur to give it back. */
export function overrideStatusBar(style: StatusBarStyle | null) {
  override = style;
  apply();
}

if (Platform.OS === 'android') {
  // twice: the rebuilt window can land a moment after the theme change is reported
  Appearance.addChangeListener(() => { setTimeout(apply, 300); setTimeout(apply, 1200); });
  AppState.addEventListener('change', (s) => { if (s === 'active') setTimeout(apply, 100); });
}
