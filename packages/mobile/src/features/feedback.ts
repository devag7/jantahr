import { Alert, Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import type { SessionUser } from '@/types/auth';
import { api } from '@/lib/api';
import { SUPPORT_EMAIL } from '@/lib/config';

/** The app and phone details that go with every report, so it can be acted on. */
export function deviceDetails() {
  const device = Platform.OS === 'android' ? (Platform.constants as { Brand?: string; Model?: string }) : {};
  return [
    `App: JantaHR ${Constants.expoConfig?.version ?? ''}`,
    `Phone: ${[device.Brand, device.Model].filter(Boolean).join(' ') || Platform.OS}`,
    `${Platform.OS === 'android' ? 'Android API' : Platform.OS === 'ios' ? 'iOS' : 'OS'}: ${Platform.Version}`,
  ].join('\n');
}

/**
 * Opens an email to the team. A phone with no email app turns `mailto:` down: then the address is shown instead,
 * so the tap never does nothing.
 */
export async function emailUs(subject: string, body?: string) {
  const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ''}`;
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('No email app on this phone', `Write to us at ${SUPPORT_EMAIL} from any email app or the website.`);
  }
}

/**
 * Sends feedback from inside the app (no email app needed), through the same message service as the website's
 * contact form: it reaches the support inbox with Reply-To set to the person's email.
 */
export function sendFeedback(user: SessionUser | null, text: string) {
  const name = (user?.employee?.fullName || user?.email.split('@')[0] || 'JantaHR app user').padEnd(2, '.').slice(0, 100);
  return api.post<{ ok: true }>('/contact', {
    name,
    email: user?.email,
    company: user?.company.name?.slice(0, 120) || undefined,
    topic: 'support',
    message: `[App feedback]\n${text.trim()}\n\n---\n${deviceDetails()}`.slice(0, 4000),
  });
}
