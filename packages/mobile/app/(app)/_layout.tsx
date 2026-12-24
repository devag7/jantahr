import * as React from 'react';
import { Stack } from 'expo-router';
import { useAuth } from '@/auth/auth';
import { usePushNotifications } from '@/features/push';
import { useHasFeature } from '@/features/queries';
import { stopReminders, useReminders } from '@/features/reminders';
import { font, type, useTheme } from '@/ui/theme';

/** Signed-in screens: the tabs, then details and forms pushed over them (forms slide up as sheets). */
export default function AppLayout() {
  const { colors } = useTheme();
  usePushNotifications();
  const { user } = useAuth();
  // attendance can be switched off for the company (web: Settings > Modules): then no check-in reminders either
  const attendanceOn = useHasFeature('attendance');
  useReminders(!!user?.employee && attendanceOn);
  React.useEffect(() => { if (!attendanceOn) void stopReminders(); }, [attendanceOn]);
  const sheet = { presentation: 'modal' as const, animation: 'slide_from_bottom' as const };
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.primary,
        headerTitleStyle: { ...type.body, fontFamily: font.semibold, color: colors.text },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="apply-leave" options={{ title: 'Apply for leave', ...sheet }} />
      <Stack.Screen name="attendance-request" options={{ title: 'Attendance request', ...sheet }} />
      <Stack.Screen name="comp-off" options={{ title: 'Comp-off', ...sheet }} />
      <Stack.Screen name="expenses/new" options={{ title: 'New expense claim', ...sheet }} />
      <Stack.Screen name="expenses/index" options={{ title: 'Expenses' }} />
      <Stack.Screen name="payslip/[id]" options={{ title: 'Payslip' }} />
      <Stack.Screen name="approvals" options={{ title: 'Approvals' }} />
      <Stack.Screen name="team" options={{ title: 'My team' }} />
      <Stack.Screen name="people/index" options={{ title: 'People' }} />
      <Stack.Screen name="people/[id]" options={{ title: '' }} />
      <Stack.Screen name="goals/index" options={{ title: 'Goals and reviews' }} />
      <Stack.Screen name="goals/new" options={{ title: 'New goal', ...sheet }} />
      <Stack.Screen name="goals/[id]" options={{ title: 'Update progress', ...sheet }} />
      <Stack.Screen name="review/[id]" options={{ title: 'Review' }} />
      <Stack.Screen name="holidays" options={{ title: 'Holidays' }} />
      <Stack.Screen name="documents" options={{ title: 'My documents' }} />
      <Stack.Screen name="profile" options={{ title: 'Profile' }} />
      <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
      <Stack.Screen name="policies" options={{ title: 'Policies' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="feedback" options={{ title: 'Send feedback', ...sheet }} />
    </Stack>
  );
}

// a screen that throws shows a retry instead of a blank page
export { ScreenError as ErrorBoundary } from '@/ui/error-boundary';
