import * as React from 'react';
import { View } from 'react-native';
import { markRemindersPrompted, reminderState, remindersPrompted, turnOnReminders, type ReminderState } from './reminders';
import { SYSTEM_SETTINGS } from '@/lib/config';
import { Button, Card, Text } from '@/ui/kit';
import { useToast } from '@/ui/overlays';
import { IconTile } from '@/ui/visual';
import { space, useTheme } from '@/ui/theme';

/** Whether Home should offer check-in reminders: once, while they are off. Null until known. */
export function useReminderOffer() {
  const [show, setShow] = React.useState<boolean | null>(null);
  React.useEffect(() => {
    let live = true;
    void Promise.all([reminderState(), remindersPrompted()]).then(([s, asked]) => { if (live) setShow(s === 'off' && !asked); });
    return () => { live = false; };
  }, []);
  return [show, setShow] as const;
}

/**
 * A one-time card on Home offering check-in reminders. Android asks for notification permission only after
 * "Remind me"; "Not now" hides the card for good (Settings keeps the switch).
 */
export function ReminderPrompt({ onDone }: { onDone: () => void }) {
  const { colors } = useTheme();
  const toast = useToast();
  const [busy, setBusy] = React.useState(false);
  const done = () => { void markRemindersPrompted(); onDone(); };
  const turnOn = async () => {
    setBusy(true);
    const state = await turnOnReminders().catch((): ReminderState => 'off').finally(() => setBusy(false));
    done();
    if (state === 'on') toast('We will remind you at 9:30 on working days', 'success');
    else if (state === 'blocked') toast(`Allow notifications for JantaHR in ${SYSTEM_SETTINGS} to get reminders`, 'error');
  };
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
        <IconTile icon="alarm-outline" color={colors.primary} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text bold>Never forget to check in</Text>
          <Text variant="caption" tone="secondary">A nudge at 9:30 on working days, skipped once you have checked in, and at 6:30 pm if you are still checked in.</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <Button title="Not now" kind="ghost" compact style={{ flex: 1 }} onPress={done} />
        <Button title="Remind me" compact style={{ flex: 1 }} loading={busy} onPress={() => void turnOn()} />
      </View>
    </Card>
  );
}
