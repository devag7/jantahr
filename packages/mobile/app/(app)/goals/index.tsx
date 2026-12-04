import * as React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/auth/auth';
import { ended, GOAL_STATUS, REVIEW_STATUS, runningGoals, weightNow } from '@/features/goals';
import { ModuleGate } from '@/features/module-gate';
import { useMyAppraisals, useMyGoals } from '@/features/queries';
import { Stars } from '@/features/rating';
import { errorMessage } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { Goal } from '@/types/performance';
import { Badge, Button, Card, EmptyState, ErrorState, LinkButton, Page, Row, Section, SkeletonCard, Text } from '@/ui/kit';
import { ProgressRing } from '@/ui/visual';
import { space, useTheme } from '@/ui/theme';

/** Your goals and how they are going, a self-review when one is open, and the results of past reviews. */
export default function GoalsScreen() {
  const { user } = useAuth();
  if (!user?.employee) return <Page><EmptyState icon="person-outline" title="No employee profile" message="Your sign-in is not linked to an employee record, so there are no goals or reviews to show." /></Page>;
  return <ModuleGate feature="performance"><Goals /></ModuleGate>;
}

function Goals() {
  const { colors } = useTheme();
  const goals = useMyGoals();
  const reviews = useMyAppraisals();
  const list = goals.data ?? [];
  const open = (reviews.data ?? []).filter((a) => a.status === 'SELF_REVIEW');
  const weight = weightNow(list);
  // the weight card only means something while a goal is running; finished goals say so on their own card
  const running = runningGoals(list).length > 0;
  const refresh = () => { void goals.refetch(); void reviews.refetch(); };

  return (
    <Page onRefresh={refresh} refreshing={goals.isRefetching || reviews.isRefetching}>
      {open.map((a) => (
        <Card key={a.id} style={[styles.open, { borderColor: colors.warning }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Ionicons name="create-outline" size={22} color={colors.warning} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text bold>Your self-review is open</Text>
              <Text variant="caption" tone="secondary">{a.appraisalCycle.name}. Rate your period and say how it went; your manager reviews next.</Text>
            </View>
          </View>
          <Button title="Start self-review" compact onPress={() => router.push({ pathname: '/review/[id]', params: { id: a.id } })} />
        </Card>
      ))}

      <Section title="Your goals" action={<LinkButton title="Add goal" onPress={() => router.push('/goals/new')} />}>
        {goals.isLoading ? <SkeletonCard rows={3} /> : goals.isError && !goals.data ? <ErrorState message={errorMessage(goals.error)} onRetry={() => void goals.refetch()} /> : list.length === 0 ? (
          <EmptyState icon="flag-outline" title="No goals yet" message="Add what you want to achieve this period. Your manager approves it, then you track progress here."
            action={<Button title="Add a goal" icon="add" compact onPress={() => router.push('/goals/new')} />} />
        ) : (
          <>
            {running && <Card style={styles.summary}>
              <ProgressRing size={56} stroke={6} progress={Math.min(1, weight / 100)} color={weight > 100 ? colors.danger : colors.primary} track={colors.divider}>
                <Text bold num>{weight}%</Text>
              </ProgressRing>
              <View style={{ flex: 1, gap: 2 }}>
                <Text bold>{weight >= 100 ? 'Your goals add up to 100%' : `${100 - weight}% of weight left to plan`}</Text>
                <Text variant="caption" tone="secondary">Goals for the same period can carry up to 100% between them.</Text>
              </View>
            </Card>}
            {list.map((g) => <GoalCard key={g.id} g={g} />)}
          </>
        )}
      </Section>

      <Section title="Reviews">
        {reviews.isLoading ? <SkeletonCard rows={2} /> : reviews.isError && !reviews.data ? <ErrorState message={errorMessage(reviews.error)} onRetry={() => void reviews.refetch()} /> : (reviews.data ?? []).length === 0 ? (
          <EmptyState icon="ribbon-outline" title="No reviews yet" message="When HR starts a review cycle, it shows here with your self-review." />
        ) : (
          <Card padded={false}>
            {(reviews.data ?? []).map((a, i, all) => (
              <Row key={a.id} icon="ribbon-outline" iconTone={colors.leave} title={a.appraisalCycle.name} subtitle={REVIEW_STATUS[a.status]?.label ?? a.status}
                right={a.status === 'COMPLETED' ? <Stars value={a.finalRating} /> : undefined}
                onPress={() => router.push({ pathname: '/review/[id]', params: { id: a.id } })} last={i === all.length - 1} />
            ))}
          </Card>
        )}
      </Section>
    </Page>
  );
}

function GoalCard({ g }: { g: Goal }) {
  const { colors } = useTheme();
  const st = GOAL_STATUS[g.status] ?? { label: g.status, tone: 'neutral' as const };
  const facts = [g.targetValue && `Target ${g.targetValue}`, g.achievedValue && `Achieved ${g.achievedValue}`].filter(Boolean).join(' · ');
  const canUpdate = g.status !== 'REJECTED';
  const body = (
    <>
      <View style={styles.goalHead}>
        <Text bold style={{ flex: 1 }}>{g.title}</Text>
        <Badge label={st.label} tone={st.tone} />
      </View>
      <Text variant="caption" tone="secondary" num>{ended(g) ? `${g.weightage}% weight · ended ${formatDate(g.endDate)}` : `${g.weightage}% weight · ${formatDate(g.startDate, false)} to ${formatDate(g.endDate)}`}</Text>
      {!!facts && <Text variant="caption" tone="secondary">{facts}</Text>}
      <View style={styles.ratings}>
        <Stars label="You" value={g.selfRating} />
        <Stars label="Manager" value={g.managerRating} />
        {canUpdate && <Text variant="caption" tone="accent" bold style={{ marginLeft: 'auto' }}>Update progress</Text>}
      </View>
    </>
  );
  if (!canUpdate) return <Card style={styles.goal}>{body}</Card>;
  return (
    <Card padded={false}>
      <Pressable onPress={() => router.push({ pathname: '/goals/[id]', params: { id: g.id } })} accessibilityRole="button"
        accessibilityLabel={`${g.title}, ${st.label}, ${g.weightage}% weight`} accessibilityHint="Opens it to update progress"
        android_ripple={Platform.OS === 'android' ? { color: colors.cardPressed, foreground: true } : undefined}
        style={({ pressed }) => [styles.goal, Platform.OS !== 'android' && pressed && { opacity: 0.7 }]}>
        {body}
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  open: { gap: space.md, borderWidth: 1.5 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  goal: { gap: space.xs, padding: space.lg },
  goalHead: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  ratings: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginTop: space.xs },
});
