import * as React from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { GOAL_STATUS } from '@/features/goals';
import { ModuleGate } from '@/features/module-gate';
import { useMyGoals, useUpdateGoal } from '@/features/queries';
import { RatingInput } from '@/features/rating';
import { errorMessage } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { closeForm } from '@/lib/nav';
import type { Goal } from '@/types/performance';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Page, SkeletonCard, Text } from '@/ui/kit';
import { space } from '@/ui/theme';

/** Record how a goal is going: what you have achieved so far, how you rate yourself, and a note for your manager. */
export default function GoalProgress() {
  return <ModuleGate feature="performance"><Screen /></ModuleGate>;
}

function Screen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const goals = useMyGoals();
  const g = goals.data?.find((x) => x.id === id);
  if (goals.isLoading) return <Page><SkeletonCard rows={3} /></Page>;
  if (goals.isError && !goals.data) return <Page><ErrorState message={errorMessage(goals.error)} onRetry={() => void goals.refetch()} /></Page>;
  if (!g) return <Page><EmptyState icon="flag-outline" title="Goal not found" message="It may have been removed." action={<Button title="Back to goals" kind="secondary" compact onPress={() => router.back()} />} /></Page>;
  return <Form g={g} />;
}

function Form({ g }: { g: Goal }) {
  const update = useUpdateGoal();
  const [achieved, setAchieved] = React.useState(g.achievedValue ?? '');
  const [rating, setRating] = React.useState(Math.round(g.selfRating ?? 0));
  const [comment, setComment] = React.useState(g.selfComment ?? '');
  const st = GOAL_STATUS[g.status];
  const save = () => update.mutate(
    { id: g.id, achievedValue: achieved.trim(), selfComment: comment.trim(), ...(rating ? { selfRating: rating } : {}) },
    { onSuccess: () => closeForm('/goals') },
  );

  return (
    <Page>
      <Card style={{ gap: space.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}>
          <Text bold style={{ flex: 1 }}>{g.title}</Text>
          {st && <Badge label={st.label} tone={st.tone} />}
        </View>
        {!!g.description && <Text variant="caption" tone="secondary">{g.description}</Text>}
        <Text variant="caption" tone="tertiary" num>{`${g.weightage}% weight${g.targetValue ? ` · target ${g.targetValue}` : ''} · until ${formatDate(g.endDate)}`}</Text>
      </Card>
      {g.status === 'PENDING' && <Text variant="caption" tone="secondary">Your manager has not approved this goal yet. You can still note progress.</Text>}
      <Field label="Achieved so far" value={achieved} onChangeText={setAchieved} placeholder={g.targetValue ? `Target: ${g.targetValue}` : 'For example: 18% faster'} maxLength={100} />
      <RatingInput label="How are you doing?" value={rating} onChange={setRating} />
      <Field label="Note for your manager (optional)" value={comment} onChangeText={setComment} multiline placeholder="What went well, what is in the way" maxLength={2000} />
      {!!g.managerComment && (
        <Card style={{ gap: space.xs }}>
          <Text variant="caption" tone="secondary" bold>Your manager said</Text>
          <Text>{g.managerComment}</Text>
        </Card>
      )}
      <Button title="Save progress" onPress={save} loading={update.isPending} />
    </Page>
  );
}
