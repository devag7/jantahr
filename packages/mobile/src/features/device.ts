import { Alert, Linking, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Location from 'expo-location';
import type { LocalFile } from '@/lib/files';

const askSettings = (what: string) => Alert.alert(`${what} is off for JantaHR`, `Allow it in Settings to use this.`, [
  { text: 'Not now', style: 'cancel' }, { text: 'Open Settings', onPress: () => void Linking.openSettings() },
]);

/**
 * Why a check-in went without a position: permission refused (`denied`), refused for good so only Settings can
 * change it (`blocked`), the phone's location switched off (`off`), or no fix in 10 s (`nofix`).
 */
export type LocationProblem = 'denied' | 'blocked' | 'off' | 'nofix';

/**
 * The phone's position for a check-in, or null with the reason (see LocationProblem). Offices with a geo-fence refuse
 * a check-in without it; the API says so in its error, and the app turns that into what to do on this phone.
 * `approximate` is true when Android shares only approximate location, which can put someone hundreds of metres away.
 */
let settingsOffered = false;
export async function currentPosition(): Promise<
  { coords: { latitude: number; longitude: number }; approximate: boolean; problem?: undefined } | { coords: null; approximate?: undefined; problem: LocationProblem }
> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) {
      // Android stops asking after two refusals: point to Settings once per app start, or geo-fenced check-ins stay blocked
      if (!perm.canAskAgain && !settingsOffered) { settingsOffered = true; askSettings('Location'); }
      return { coords: null, problem: perm.canAskAgain ? 'denied' : 'blocked' };
    }
    // with location switched off Android fails the request at once: say so instead of a vague "location required"
    if (!(await Location.hasServicesEnabledAsync().catch(() => true))) return { coords: null, problem: 'off' };
    const approximate = perm.android?.accuracy === 'coarse';
    const fix = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null),
      new Promise<null>((r) => setTimeout(() => r(null), 10_000)),
    ]);
    const pos = fix ?? (await Location.getLastKnownPositionAsync().catch(() => null));
    return pos ? { coords: { latitude: pos.coords.latitude, longitude: pos.coords.longitude }, approximate } : { coords: null, problem: 'nofix' };
  } catch {
    return { coords: null, problem: 'nofix' };
  }
}

/** What to do on this phone when the API refused a check-in for want of a position (or too far, with approximate location). */
export function locationAdvice(problem: LocationProblem | undefined, approximate: boolean | undefined): string | null {
  switch (problem) {
    case 'off': return 'Your phone\'s location is switched off. Turn on Location from the quick settings, then check in again.';
    case 'denied': return 'Your company checks your location at check-in. Tap Check in again and choose "While using the app".';
    case 'blocked': return `Location is not allowed for JantaHR. Open ${Platform.OS === 'ios' ? 'Settings > JantaHR > Location' : 'Android settings > Apps > JantaHR > Permissions > Location'}, allow it, then check in again.`;
    case 'nofix': return 'Your phone could not find its location in time. Step near a window or outside, wait a few seconds, then try again.';
    default: return approximate ? 'JantaHR gets only your approximate location, which can be far off. Allow "Use precise location" for JantaHR in Android settings, then try again.' : null;
  }
}

async function cameraAllowed() {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) askSettings('The camera');
  return perm.granted;
}

/** A front-camera photo for the check-in, as the web sends it: 480 px wide JPEG in a data URL. */
export async function takeSelfie(): Promise<string | null> {
  if (!(await cameraAllowed())) return null;
  const shot = await ImagePicker.launchCameraAsync({ cameraType: ImagePicker.CameraType.front, mediaTypes: ['images'], quality: 0.8 });
  if (shot.canceled || !shot.assets[0]) return null;
  const image = await ImageManipulator.manipulate(shot.assets[0].uri).resize({ width: 480 }).renderAsync();
  const saved = await image.saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG });
  return saved.base64 ? `data:image/jpeg;base64,${saved.base64}` : null;
}

/** A receipt photo (or one from the gallery picker, which needs no permission), shrunk to 1600 px. */
export async function pickReceipt(source: 'camera' | 'library'): Promise<LocalFile | null> {
  if (source === 'camera' && !(await cameraAllowed())) return null;
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8 };
  const result = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (result.canceled || !result.assets[0]) return null;
  const a = result.assets[0];
  const image = await ImageManipulator.manipulate(a.uri).resize(a.width > a.height ? { width: Math.min(1600, a.width) } : { height: Math.min(1600, a.height) }).renderAsync();
  const saved = await image.saveAsync({ compress: 0.75, format: SaveFormat.JPEG });
  return { uri: saved.uri, name: `receipt-${Date.now()}.jpg`, mimeType: 'image/jpeg' };
}
