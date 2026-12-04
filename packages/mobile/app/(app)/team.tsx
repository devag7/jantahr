import * as React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useHasFeature, useManagerDashboard } from '@/features/queries';
import { errorMessage } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { Badge, Button, Card, EmptyState, ErrorState, Page, Row, Section, SkeletonCard, Text } from '@/ui/kit';
import { Avatar, AvatarStack, ProgressRing } from '@/ui/visual';
import { space, useTheme } from '@/ui/theme';

/** Who reports to you and who is in today, plus leave coming up. */
export default function Team() {
  const { colors } = useTheme();
  const q = useManagerDashboard(true);
  // with attendance switched off nobody checks in, so "who is in" would be wrong: show the team without presence
  const presence = useHasFeature('attendance');
  const d = q.data;
  return (
    <Page onRefresh={() => void q.refetch()} refreshing={q.isRefetching}>
      {q.isLoading ? <SkeletonCard rows={4} /> : !d ? <ErrorState message={errorMessage(q.error)} onRetry={() => void q.refetch()} /> : (
        <>
          <Card style={styles.summary}>
            {presence ? (
              <ProgressRing size={96} stroke={9} progress={d.teamSize ? d.presentToday / d.teamSize : 0} color={colors.success} track={colors.divider}>
                <Text variant="heading" num>{d.presentToday}/{d.teamSize}</Text>
                <Text variant="caption" tone="tertiary">in today</Text>
              </ProgressRing>
            ) : (
              <View style={{ alignItems: 'center', minWidth: 96 }}>
                <Text variant="heading" num>{d.teamSize}</Text>
                <Text variant="caption" tone="tertiary">in your team</Text>
              </View>
            )}
            <View style={{ flex: 1, gap: space.md }}>
              <View style={{ flexDirection: 'row', gap: space.lg }}>
                <Stat label="On leave" value={d.onLeaveToday} color={colors.leave} />
                {presence && <Stat label="Not in" value={Math.max(0, d.teamSize - d.presentToday - d.onLeaveToday)} />}
              </View>
              {d.team.length > 0 && <AvatarStack names={d.team.map((m) => m.name)} size={30} max={5} ring={colors.card} />}
            </View>
          </Card>
          <Section title={presence ? 'Today' : 'Your team'}>
            {d.team.length === 0 ? <EmptyState icon="people-outline" title="No one reports to you" message="When HR sets you as someone's manager, they show here." action={<Button title="Find someone in People" kind="secondary" compact onPress={() => router.push('/people')} />} /> : (
              <Card padded={false}>
                {d.team.map((m, i) => (
                  <View key={m.id} accessible accessibilityLabel={[m.name, m.designation, presence ? (m.presentToday ? 'in today' : 'not in') : null].filter(Boolean).join(', ')} style={[styles.member, i < d.team.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}>
                    <View>
                      <Avatar name={m.name} size={44} />
                      {presence && <View style={[styles.presence, { backgroundColor: m.presentToday ? colors.success : colors.textTertiary, borderColor: colors.card }]} />}
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text numberOfLines={1}>{m.name}</Text>
                      <Text variant="caption" tone="secondary" numberOfLines={1}>{[m.designation, m.code].filter(Boolean).join(' · ')}</Text>
                    </View>
                    {presence && <Badge label={m.presentToday ? 'In' : 'Not in'} tone={m.presentToday ? 'success' : 'neutral'} />}
                  </View>
                ))}
              </Card>
            )}
          </Section>
          {d.upcomingLeaves.length > 0 && (
            <Section title="Leave coming up">
              <Card padded={false}>
                {d.upcomingLeaves.map((l, i) => <Row key={`${l.employee}-${l.from}`} icon="airplane-outline" iconTone={colors.leave} title={l.employee} subtitle={`${l.type} · ${formatDate(l.from)}${l.to !== l.from ? ` to ${formatDate(l.to)}` : ''}`} last={i === d.upcomingLeaves.length - 1} />)}
              </Card>
            </Section>
          )}
        </>
      )}
    </Page>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color?: string }) {
  return <View style={{ gap: 2 }}><Text variant="heading" num style={color ? { color } : undefined}>{value}</Text><Text variant="caption" tone="secondary">{label}</Text></View>;
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.xl },
  member: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  presence: { position: 'absolute', right: -1, bottom: -1, width: 14, height: 14, borderRadius: 7, borderWidth: 2.5 },
});
