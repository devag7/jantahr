import * as React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { financialYearEnd, weightNow } from '@/features/goals';
import { ModuleGate } from '@/features/module-gate';
import { useCreateGoal, useMyGoals } from '@/features/queries';
import { formatDate, isoDate } from '@/lib/format';
import { closeForm } from '@/lib/nav';
import { CalendarPicker } from '@/ui/calendar';
import { Button, Field, Page, Text } from '@/ui/kit';
import { Sheet } from '@/ui/overlays';
import { radius, space, useTheme } from '@/ui/theme';

/** A new goal for yourself: what, how much it counts, the target and the period. Your manager approves it. */
export default function NewGoal() {
  return <ModuleGate feature="performance"><Form /></ModuleGate>;
}

function Form() {
  const { colors } = useTheme();
  const create = useCreateGoal();
  const goals = useMyGoals();
  const left = Math.max(0, 100 - weightNow(goals.data ?? []));
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [weight, setWeight] = React.useState('');
  const [target, setTarget] = React.useState('');
  const [from, setFrom] = React.useState(isoDate(new Date()));
  const [to, setTo] = React.useState(financialYearEnd());
  const [picking, setPicking] = React.useState(false);
  const [tried, setTried] = React.useState(false);

  const w = Number(weight);
  const errors = {
    title: title.trim().length < 2 ? 'Say what the goal is.' : null,
    weight: !weight.trim() || !Number.isFinite(w) || w < 1 || w > 100 ? 'A number from 1 to 100.' : null,
    period: to < from ? 'The end is before the start.' : null,
  };
  const ok = !errors.title && !errors.weight && !errors.period;

  const submit = () => {
    setTried(true);
    if (!ok) return;
    create.mutate(
      { title: title.trim(), description: description.trim() || undefined, weightage: w, targetValue: target.trim() || undefined, startDate: from, endDate: to },
      { onSuccess: () => closeForm('/goals') },
    );
  };

  return (
    <Page>
      <Field label="Goal" value={title} onChangeText={setTitle} placeholder="For example: Reduce API response time" error={tried ? errors.title : null} maxLength={200} />
      <Field label="Details (optional)" value={description} onChangeText={setDescription} multiline placeholder="How you will get there, what done looks like" maxLength={2000} />
      <Field label="Weight (%)" value={weight} onChangeText={(t) => setWeight(t.replace(/[^\d.]/g, ''))} keyboardType="numeric" placeholder={left ? String(Math.min(left, 30)) : '10'}
        error={tried ? errors.weight : null} hint={`How much this goal counts. ${left}% is still free for goals running now.`} maxLength={5} />
      <Field label="Target (optional)" value={target} onChangeText={setTarget} placeholder="For example: 30% faster" maxLength={100} />

      <View style={{ gap: space.xs }}>
        <Text variant="caption" tone="secondary" bold>Period</Text>
        <Pressable onPress={() => setPicking(true)} accessibilityRole="button" accessibilityLabel={`Period, ${formatDate(from)} to ${formatDate(to)}. Change`}
          style={[styles.period, { backgroundColor: colors.card, borderColor: tried && errors.period ? colors.danger : colors.border }]}>
          <Ionicons name="calendar-outline" size={18} color={colors.primary} />
          <Text style={{ flex: 1 }}>{formatDate(from)} to {formatDate(to)}</Text>
          <Text variant="caption" tone="accent" bold>Change</Text>
        </Pressable>
        {tried && errors.period ? <Text variant="caption" tone="danger">{errors.period}</Text> : <Text variant="caption" tone="tertiary">Usually until the end of the financial year.</Text>}
      </View>

      <Button title="Send to my manager" icon="send" onPress={submit} loading={create.isPending} />
      <Text variant="caption" tone="tertiary" style={{ textAlign: 'center' }}>It counts once your manager approves it.</Text>

      <Sheet open={picking} onClose={() => setPicking(false)} title="Goal period">
        <Text variant="caption" tone="secondary">Tap the first day, then the last.</Text>
        <CalendarPicker from={from} to={to} onChange={(a, b) => { if (a) setFrom(a); if (b) setTo(b); if (a && b && a !== b) setPicking(false); }} />
      </Sheet>
    </Page>
  );
}

const styles = StyleSheet.create({
  period: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 52, borderRadius: radius.md, borderWidth: 1.5, paddingHorizontal: space.md },
});
