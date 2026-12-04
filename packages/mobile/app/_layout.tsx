import * as React from 'react';
import { AppState, Platform } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import { ApiError } from '@/lib/api';
import { AuthProvider, useAuth } from '@/auth/auth';
import { AppLockProvider } from '@/auth/lock';
import { ToastProvider } from '@/ui/overlays';
import { useTheme } from '@/ui/theme';
import '@/ui/status-bar';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

// A module the Super Admin switched off answers 403 MODULE_OFF: re-read the switches at once so its screens disappear.
const onModuleOff = (e: unknown) => {
  if (e instanceof ApiError && e.code === 'MODULE_OFF') void queryClient.invalidateQueries({ queryKey: ['entitlements'] });
};
const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: onModuleOff }),
  mutationCache: new MutationCache({ onError: onModuleOff }),
  // a 403 will not turn into a 200 by asking again
  defaultOptions: { queries: { staleTime: 30_000, retry: (n, e) => !(e instanceof ApiError && e.status === 403) && n < 1, refetchOnWindowFocus: true } },
});
// "window focus" on a phone is the app coming back to the foreground
if (Platform.OS !== 'web') AppState.addEventListener('change', (s) => focusManager.setFocused(s === 'active'));

function Routes() {
  const { status } = useAuth();
  const { colors, dark } = useTheme();
  // embedded in the Android build by the expo-font plugin; this also loads them for the browser preview
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular: require('../assets/fonts/Inter_400Regular.ttf'),
    Inter_600SemiBold: require('../assets/fonts/Inter_600SemiBold.ttf'),
  });
  const ready = status !== 'loading' && (fontsLoaded || !!fontError);
  React.useEffect(() => { void SystemUI.setBackgroundColorAsync(colors.background); }, [colors.background]);
  React.useEffect(() => { if (ready) void SplashScreen.hideAsync().catch(() => undefined); }, [ready]);
  if (!ready) return null;
  const signedIn = status === 'authenticated';
  return (
    <AppLockProvider active={signedIn}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
    </AppLockProvider>
  );
}

/** Keyboard insets for edge-to-edge Android (the browser preview has no native keyboard module). */
const Keyboard = ({ children }: { children: React.ReactNode }) => (Platform.OS === 'web' ? <>{children}</> : <KeyboardProvider>{children}</KeyboardProvider>);

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <Keyboard>
          <QueryClientProvider client={queryClient}>
            <ToastProvider>
              <AuthProvider>
                <Routes />
              </AuthProvider>
            </ToastProvider>
          </QueryClientProvider>
        </Keyboard>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// a screen that throws shows a retry instead of a blank page
export { ScreenError as ErrorBoundary } from '@/ui/error-boundary';
