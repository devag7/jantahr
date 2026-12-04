import * as React from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { REVIEW_STATUS, REVIEW_STEPS } from '@/features/goals';
import { ModuleGate } from '@/features/module-gate';
import { useAppraisal, useSelfReview } from '@/features/queries';
import { RATING_MEANING, RatingInput, Stars } from '@/features/rating';
import { errorMessage } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { AppraisalDetail } from '@/types/performance';
import { Badge, Button, Card, ErrorState, Field, Page, Section, SkeletonCard, Text } from '@/ui/kit';
import { radius, space, useTheme } from '@/ui/theme';

/**
 * One review: where it is (you, your manager, HR, done), your self-review form while it is open, and the outcome once
 * it is completed. Ratings and comments from your manager and HR show only when the review is completed; salary
 * changes are not shown here.
 */
export default function ReviewScreen() {
  return <ModuleGate feature="performance"><Review /></ModuleGate>;
}

function Review() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const q = useAppraisal(id);
  if (q.isLoading) return <Page><SkeletonCard rows={2} /><SkeletonCard rows={3} /></Page>;
  if (!q.data) return <Page><ErrorState message={errorMessage(q.error)} onRetry={() => void q.refetch()} /></Page>;
  const a = q.data;
  const done = a.status === 'COMPLETED';
  return (
    <Page onRefresh={() => void q.refetch()} refreshing={q.isRefetching}>
      <Card style={{ gap: space.md }}>
        <View style={{ gap: 2 }}>
          <Text variant="heading" accessibilityRole="header">{a.appraisalCycle.name}</Text>
          <Text variant="caption" tone="secondary">{formatDate(a.appraisalCycle.startDate)} to {formatDate(a.appraisalCycle.endDate)}</Text>
        </View>
        <Steps status={a.status} />
        <Badge label={REVIEW_STATUS[a.status]?.label ?? a.status} tone={REVIEW_STATUS[a.status]?.tone ?? 'neutral'} />
      </Card>

      {done && <Outcome a={a} />}
      {a.status === 'SELF_REVIEW' ? <SelfReviewForm id={a.id} /> : a.selfRating != null && (
        <Section title="Your self-review">
          <Card style={{ gap: space.xs }}>
            <Stars label="You rated yourself" value={a.selfRating} />
            {!!a.selfComment && <Text>{a.selfComment}</Text>}
            {!done && <Text variant="caption" tone="tertiary">{a.status === 'MANAGER_REVIEW' ? 'Your manager reviews it next.' : 'HR finishes the review next.'}</Text>}
          </Card>
        </Section>
      )}

      {a.goals.length > 0 && (
        <Section title="Goals in this period">
          <Card padded={false}>
            {a.goals.map((g, i) => (
              <View key={g.id} style={[styles.goal, i < a.goals.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text>{g.title}</Text>
                  <Text variant="caption" tone="secondary" num>{`${g.weightage}% weight${g.achievedValue ? ` · achieved ${g.achievedValue}` : ''}`}</Text>
                </View>
                <View style={{ gap: 4, alignItems: 'flex-end' }}>
                  <Stars label="You" value={g.selfRating} />
                  {done && <Stars label="Manager" value={g.managerRating} />}
                </View>
              </View>
            ))}
          </Card>
        </Section>
      )}
    </Page>
  );
}

/** You → Manager → HR → Done, with the steps behind you ticked. */
function Steps({ status }: { status: string }) {
  const { colors } = useTheme();
  const at = REVIEW_STEPS.findIndex((s) => s.status === status);
  return (
    <View style={styles.steps} accessible accessibilityLabel={at >= 0 ? `Step ${at + 1} of ${REVIEW_STEPS.length}: ${REVIEW_STEPS[at].label}` : undefined}>
      {REVIEW_STEPS.map((s, i) => {
        const past = at >= 0 && (i < at || status === 'COMPLETED');
        const now = i === at && status !== 'COMPLETED';
        const fill = past ? colors.success : now ? colors.primary : colors.divider;
        return (
          <View key={s.status} style={{ flex: 1, gap: 4 }}>
            <View style={[styles.bar, { backgroundColor: fill }]} />
            <Text variant="caption" bold={now} tone={now ? 'accent' : past ? 'secondary' : 'tertiary'}>{s.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

function Outcome({ a }: { a: AppraisalDetail }) {
  const { colors } = useTheme();
  const final = a.finalRating != null ? Number(a.finalRating) : null;
  return (
    <Section title="Result">
      <Card style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <View style={[styles.final, { backgroundColor: colors.primarySoft }]}>
            <Text variant="title" num style={{ color: colors.primary }}>{final ?? '-'}</Text>
            <Text variant="caption" tone="secondary">of 5</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text bold>Final rating</Text>
            {final != null && <Text variant="caption" tone="secondary">{RATING_MEANING[Math.round(final)]}</Text>}
            {a.goalScore != null && <Text variant="caption" tone="tertiary" num>Goal score {a.goalScore} of 5</Text>}
          </View>
        </View>
        {a.promotionRecommended && <Badge label="Recommended for promotion" tone="success" />}
        {!!a.managerComment && <Quote who="Your manager" text={a.managerComment} />}
        {!!a.hrComment && <Quote who="HR" text={a.hrComment} />}
      </Card>
    </Section>
  );
}

function Quote({ who, text }: { who: string; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.quote, { borderLeftColor: colors.border }]}>
      <Text variant="caption" tone="secondary" bold>{who}</Text>
      <Text>{text}</Text>
    </View>
  );
}

function SelfReviewForm({ id }: { id: string }) {
  const send = useSelfReview();
  const [rating, setRating] = React.useState(0);
  const [comment, setComment] = React.useState('');
  const [tried, setTried] = React.useState(false);
  const errors = { rating: rating ? null : 'Pick a rating.', comment: comment.trim().length >= 3 ? null : 'Write a few words about your period.' };
  const go = () => send.mutate({ id, selfRating: rating, selfComment: comment.trim() });
  const submit = () => {
    setTried(true);
    if (errors.rating || errors.comment) return;
    // it moves to the manager and cannot be changed after that
    if (Platform.OS === 'web') return go();
    Alert.alert('Send your self-review?', 'Your manager reviews it next. You cannot change it after sending.', [{ text: 'Keep editing', style: 'cancel' }, { text: 'Send', onPress: go }]);
  };
  return (
    <Section title="Your self-review">
      <Card style={{ gap: space.lg }}>
        <RatingInput label="How did your period go?" value={rating} onChange={setRating} />
        {tried && errors.rating && <Text variant="caption" tone="danger">{errors.rating}</Text>}
        <Field label="What you achieved and what you learned" value={comment} onChangeText={setComment} multiline maxLength={4000}
          placeholder="Your main results, what helped, what got in the way" error={tried ? errors.comment : null} />
        <Button title="Send to my manager" icon="send" onPress={submit} loading={send.isPending} />
      </Card>
    </Section>
  );
}

const styles = StyleSheet.create({
  steps: { flexDirection: 'row', gap: space.sm },
  bar: { height: 4, borderRadius: 2 },
  final: { width: 72, height: 72, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  goal: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  quote: { borderLeftWidth: 3, paddingLeft: space.md, gap: 2 },
});
