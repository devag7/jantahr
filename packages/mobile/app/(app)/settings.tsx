import { useHasFeature } from '@/features/queries';
import * as React from 'react';
import { Alert, Linking, Platform, Switch } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { useAuth } from '@/auth/auth';
import { useAppLock } from '@/auth/lock';
import { pushState, turnOffPush, turnOnPush, type PushState } from '@/features/push';
import { reminderState, turnOffReminders, turnOnReminders, type ReminderState } from '@/features/reminders';
import { SYSTEM_SETTINGS, webUrl } from '@/lib/config';
import { Card, Page, Row, Section, Text } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

const web = (path: string) => () => void WebBrowser.openBrowserAsync(webUrl(path));

export default function Settings() {
  const { colors } = useTheme();
  const { user } = useAuth();
  // no check-in reminders when attendance is switched off for the company
  const attendanceOn = useHasFeature('attendance');
  const lock = useAppLock();
  const [push, setPush] = React.useState<PushState>('unsupported');
  React.useEffect(() => { void pushState().then(setPush); }, []);
  const [remind, setRemind] = React.useState<ReminderState>('unsupported');
  React.useEffect(() => { void reminderState().then(setRemind); }, []);
  const blocked = () => Alert.alert('Notifications are blocked', `Allow notifications for JantaHR in ${SYSTEM_SETTINGS}.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Open settings', onPress: () => void Linking.openSettings() }]);
  const toggleRemind = async (on: boolean) => {
    if (!on) { await turnOffReminders(); return setRemind('off'); }
    const s = await turnOnReminders();
    if (s === 'blocked') blocked();
    setRemind(s === 'blocked' ? 'off' : s);
  };
  const togglePush = async (on: boolean) => {
    if (!on) { await turnOffPush(); return setPush('off'); }
    // once Android has blocked the prompt, only its own settings can allow notifications again
    if (push === 'blocked') return Alert.alert('Notifications are blocked', `Allow notifications for JantaHR in ${SYSTEM_SETTINGS}.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Open settings', onPress: () => void Linking.openSettings() }]);
    setPush((await turnOnPush()).state);
  };
  const toggle = async (on: boolean) => {
    if (on && !lock.available) return Alert.alert('No screen lock on this phone', Platform.OS === 'ios' ? 'Set up Face ID, Touch ID or a passcode in Settings first.' : 'Set up a fingerprint, face or PIN in Android settings first.');
    await lock.setEnabled(on);
  };
  return (
    <Page>
      <Section title="Security">
        <Card padded={false}>
          <Row icon="finger-print" iconTone={colors.primary} title="App lock" group={false} subtitle={Platform.OS === 'ios' ? 'Ask for Face ID, Touch ID or your passcode when JantaHR opens' : 'Ask for your fingerprint, face or PIN when JantaHR opens'}
            right={<Switch value={lock.enabled} onValueChange={(v) => void toggle(v)} accessibilityLabel="App lock" trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />} />
          <Row icon="key-outline" iconTone={colors.warning} title="Change password" subtitle="Opens the website" onPress={web('/me/profile')} />
          <Row icon="shield-checkmark-outline" iconTone={colors.success} title="Two-factor sign-in" subtitle={user?.mfaEnabled ? 'On' : 'Off · set it up on the website'} onPress={web('/me/profile')} last />
        </Card>
      </Section>
      {/* iPhone has no server push yet, but its check-in reminders still need their switch here */}
      {(push !== 'unsupported' || (remind !== 'unsupported' && !!user?.employee && attendanceOn)) && (
        <Section title="Notifications">
          <Card padded={false}>
            {push !== 'unsupported' && <Row icon="notifications-outline" iconTone={colors.danger} title="Push notifications" group={false} subtitle="Approvals, decisions on your requests and payslips"
              right={<Switch value={push === 'on'} onValueChange={(v) => void togglePush(v)} accessibilityLabel="Push notifications" trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />} last={!user?.employee || !attendanceOn} />}
            {remind !== 'unsupported' && !!user?.employee && attendanceOn && (
              <Row icon="alarm-outline" iconTone={colors.primary} title="Check-in reminders" group={false} subtitle="9:30 on working days, and 6:30 pm if you are still checked in"
                right={<Switch value={remind === 'on'} onValueChange={(v) => void toggleRemind(v)} accessibilityLabel="Check-in reminders" trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />} last />
            )}
          </Card>
        </Section>
      )}
      <Section title="About">
        <Card padded={false}>
          <Row icon="lock-closed-outline" iconTone={colors.leave} title="Privacy notice" onPress={web('/legal/privacy')} />
          <Row icon="document-text-outline" iconTone={colors.holiday} title="Terms of service" onPress={web('/legal/terms')} />
          <Row icon="trash-outline" iconTone={colors.danger} title="Delete my account" subtitle="How it works and what is kept" onPress={web('/legal/delete-account')} last />
        </Card>
      </Section>
      <Text variant="caption" tone="tertiary">Signed in as {user?.email}</Text>
    </Page>
  );
}
