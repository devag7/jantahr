import { Linking, Platform } from 'react-native';
import Constants from 'expo-constants';

interface Extra { siteUrl: string; apiUrl: string; supabaseUrl: string; supabaseKey: string; googleWebClientId: string }
const extra = (Constants.expoConfig?.extra ?? {}) as Partial<Extra>;

/** Where the app's data comes from (app.config.ts: production unless EXPO_PUBLIC_* says otherwise). */
export const SITE_URL = (extra.siteUrl ?? 'https://jantahr.devshipit.com').replace(/\/+$/, '');
export const API_URL = (extra.apiUrl ?? `${SITE_URL}/api`).replace(/\/+$/, '');
export const SUPABASE_URL = extra.supabaseUrl ?? '';
export const SUPABASE_KEY = extra.supabaseKey ?? '';
export const GOOGLE_WEB_CLIENT_ID = extra.googleWebClientId ?? '';
export const SUPPORT_EMAIL = 'jantahr@devshipit.com';

/**
 * The iPhone app is the lighter one: payslips, HR documents and personal details stay on the website (opened in the
 * in-app browser), and check-in uses location only, no selfie. Android keeps all of them as screens.
 */
export const RECORDS_ON_WEB = Platform.OS === 'ios';

/**
 * Opens a records page (payslips, documents, personal details) in Safari itself, outside the app: on iPhone that
 * data is not shown by the app at all, not even in an in-app browser sheet.
 */
export const openRecords = (path: string) => () => void Linking.openURL(webUrl(path));

/** The settings app's name on this phone, for messages that send people there. */
export const SYSTEM_SETTINGS = Platform.OS === 'ios' ? 'Settings' : 'Android settings';

/**
 * A page of the website, opened from the app. `source=android-app` (or `ios-app` on iPhone) makes the site hide plan
 * purchases for the session: Google Play's payments policy and App Store guideline 3.1.1 both require that of
 * anything reached from a store app.
 */
const SOURCE = Platform.OS === 'ios' ? 'ios-app' : 'android-app';
export const webUrl = (path: string) => `${SITE_URL}${path}${path.includes('?') ? '&' : '?'}source=${SOURCE}`;
