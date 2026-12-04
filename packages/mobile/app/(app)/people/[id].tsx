import * as React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/auth';
import { useDirectory, useOrgChart } from '@/features/queries';
import { indexOrg, telUrl } from '@/features/people';
import type { DirectoryEntry } from '@/types/employees';
import { errorMessage } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { Badge, Button, Card, EmptyState, ErrorState, Page, Row, Section, Skeleton, SkeletonCard, Text } from '@/ui/kit';
import { Avatar } from '@/ui/visual';
import { space, useTheme } from '@/ui/theme';

const open = (id: string) => router.push({ pathname: '/people/[id]', params: { id } });

/** One person from the directory: what they do, who they report to, who reports to them, and how to reach them. */
export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { user } = useAuth();
  const dir = useDirectory();
  const org = useOrgChart();
  const qc = useQueryClient();
  // the full list plus any server searches (a company past the directory cap finds some people only that way)
  const byId = React.useMemo(() => {
    const m = new Map<string, DirectoryEntry>();
    for (const [, list] of qc.getQueriesData<DirectoryEntry[]>({ queryKey: ['people', 'directory'] })) for (const e of list ?? []) m.set(e.id, e);
    return m;
  }, [qc, dir.data]);
  const tree = React.useMemo(() => indexOrg(org.data), [org.data]);
  const p = byId.get(id);
  const me = !!p && p.id === user?.employee?.id;

  if (dir.isLoading) return <Page><Stack.Screen options={{ title: '' }} /><Card style={styles.hero}><Skeleton height={72} width={72} style={{ borderRadius: 36 }} /><Skeleton height={20} width="50%" /><Skeleton height={14} width="35%" /></Card><SkeletonCard rows={3} /></Page>;
  if (dir.isError && !dir.data) return <Page><ErrorState message={errorMessage(dir.error)} onRetry={() => void dir.refetch()} /></Page>;
  if (!p) return <Page><EmptyState icon="person-outline" title="Not in the directory" message="This person may have left the company." action={<Button title="Back to People" kind="secondary" compact onPress={() => router.back()} />} /></Page>;

  // manager and team come from the org chart; a manager who is not active (suspended) shows without a link
  const managerId = tree.managerOf.get(p.id);
  const manager = managerId ? byId.get(managerId) : undefined;
  const managerName = manager?.fullName ?? (managerId ? tree.node.get(managerId)?.name : undefined) ?? p.manager;
  const team = (tree.node.get(p.id)?.children ?? []).map((c) => {
    const d = byId.get(c.id);
    return { id: c.id, name: d?.fullName ?? c.name, role: d?.designation ?? c.designation, linked: !!d };
  }).sort((a, b) => a.name.localeCompare(b.name));
  const role = [p.designation, p.department].filter(Boolean).join(' · ');

  return (
    <Page onRefresh={() => { void dir.refetch(); void org.refetch(); }} refreshing={dir.isRefetching || org.isRefetching}>
      <Stack.Screen options={{ title: p.fullName }} />
      <Card style={styles.hero}>
        <Avatar name={p.fullName} size={72} />
        <View style={{ alignItems: 'center', gap: 2 }}>
          <Text variant="heading" accessibilityRole="header" style={{ textAlign: 'center' }}>{p.fullName}</Text>
          {!!role && <Text tone="secondary" style={{ textAlign: 'center' }}>{role}</Text>}
          <Text variant="caption" tone="tertiary" num>{p.employeeCode}</Text>
        </View>
        {me && <Badge label="This is you" tone="accent" />}
        {!me && (
          <View style={styles.actions}>
            <Button title="Email" icon="mail-outline" kind="secondary" compact style={styles.action} accessibilityLabel={`Email ${p.fullName}`}
              onPress={() => void Linking.openURL(`mailto:${p.email}`)} />
            {!!p.phone && (
              <Button title="Call" icon="call-outline" kind="secondary" compact style={styles.action} accessibilityLabel={`Call ${p.fullName}`}
                onPress={() => void Linking.openURL(telUrl(p.phone!))} />
            )}
          </View>
        )}
      </Card>

      <Section title="Work">
        <Card padded={false}>
          {managerName ? (
            <Row icon="git-merge-outline" iconTone={colors.leave} title={managerName} subtitle="Reports to"
              onPress={manager ? () => open(manager.id) : undefined} accessibilityLabel={`Reports to ${managerName}`} />
          ) : (
            <Row icon="git-merge-outline" iconTone={colors.leave} title="No manager set" subtitle="Reports to" />
          )}
          <Row icon="mail-outline" title={p.email} subtitle="Work email" />
          {!!p.phone && <Row icon="call-outline" iconTone={colors.success} title={p.phone} subtitle="Phone" />}
          {!!p.workLocation && <Row icon="location-outline" iconTone={colors.danger} title={p.workLocation} subtitle="Works from" />}
          <Row icon="calendar-outline" iconTone={colors.holiday} title={formatDate(p.dateOfJoining)} subtitle="Joined" last />
        </Card>
      </Section>

      {(team.length > 0 || org.isLoading) && (
        <Section title={team.length ? `Their team · ${team.length}` : 'Their team'}>
          {org.isLoading ? <SkeletonCard rows={2} /> : (
            <Card padded={false}>
              {team.map((m, i) => (
                <View key={m.id} style={styles.member}>
                  <Avatar name={m.name} size={40} style={styles.memberAvatar} />
                  <View style={{ flex: 1 }}>
                    <Row title={m.name} subtitle={m.role} onPress={m.linked ? () => open(m.id) : undefined} last={i === team.length - 1} />
                  </View>
                </View>
              ))}
            </Card>
          )}
        </Section>
      )}

      {me && (
        <Card padded={false}>
          <Row icon="person-circle-outline" title="Change your details" subtitle="Phone, address and emergency contact" onPress={() => router.push('/profile')} last />
        </Card>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.md, paddingVertical: space.xl },
  actions: { flexDirection: 'row', gap: space.md, alignSelf: 'stretch', marginTop: space.xs },
  action: { flex: 1 },
  member: { flexDirection: 'row', alignItems: 'center' },
  memberAvatar: { marginLeft: space.lg, marginRight: -space.sm },
});
