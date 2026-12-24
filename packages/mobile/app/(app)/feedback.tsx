import * as React from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { useAuth } from '@/auth/auth';
import { deviceDetails, emailUs, sendFeedback } from '@/features/feedback';
import { errorMessage } from '@/lib/api';
import { closeForm } from '@/lib/nav';
import { Button, Card, Field, Page, Text } from '@/ui/kit';
import { useToast } from '@/ui/overlays';
import { space } from '@/ui/theme';

/** Feedback typed in the app and sent from it: works on phones with no email app, and email stays one tap away. */
export default function Feedback() {
  const { user } = useAuth();
  const toast = useToast();
  const [text, setText] = React.useState('');
  const send = useMutation({ mutationFn: (t: string) => sendFeedback(user, t) });
  const ready = text.trim().length >= 3;
  const submit = () => {
    if (!ready || send.isPending) return;
    send.mutate(text, { onSuccess: () => { toast('Thanks. Your feedback has reached the team.'); closeForm('/more'); } });
  };
  const viaEmail = () => void emailUs('JantaHR app feedback', `${text.trim() || 'What happened, or what would you like?'}\n\n\n---\n${deviceDetails()}`);

  return (
    <Page>
      <Text tone="secondary">Something broken, confusing or missing? Tell us in your own words. The app adds its version and your phone model, nothing else.</Text>
      <Field label="Your feedback" value={text} onChangeText={setText} multiline maxLength={3000} placeholder="What happened, or what would you like?" autoFocus
        style={{ minHeight: 140, textAlignVertical: 'top' }} />
      {send.isError && <Text tone="danger" accessibilityLiveRegion="polite">{errorMessage(send.error)} You can also send it by email below.</Text>}
      <View style={{ gap: space.sm }}>
        <Button title="Send" icon="send-outline" loading={send.isPending} disabled={!ready} onPress={submit} />
        <Button title="Send by email instead" kind="ghost" onPress={viaEmail} />
      </View>
      <Card>
        <Text variant="caption" tone="secondary">Replies come to {user?.email ?? 'your email'}.</Text>
      </Card>
    </Page>
  );
}
