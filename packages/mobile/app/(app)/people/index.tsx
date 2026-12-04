import * as React from 'react';
import { FlatList, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/auth/auth';
import { DIRECTORY_CAP, useDirectory } from '@/features/queries';
import { departmentsOf, searchPeople } from '@/features/people';
import { errorMessage } from '@/lib/api';
import type { DirectoryEntry } from '@/types/employees';
import { Badge, Button, EmptyState, ErrorState, readable, Skeleton, Text } from '@/ui/kit';
import { Avatar } from '@/ui/visual';
import { radius, space, type, useTheme } from '@/ui/theme';

/** Everyone at the company: search by name, code, role or department, filter by department, open a person. */
export default function People() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const q = useDirectory();
  const [query, setQuery] = React.useState('');
  const [dept, setDept] = React.useState<string | null>(null);
  const all = React.useMemo(() => q.data ?? [], [q.data]);
  // past the API's cap the list is incomplete: ask the server for the first word typed, then match every word here
  const capped = all.length >= DIRECTORY_CAP;
  const word = useDebounced(query.trim().split(/\s+/)[0] ?? '', 300);
  const remote = useDirectory(word, capped && !!word);
  const pool = capped && word ? remote.data ?? [] : all;
  const depts = React.useMemo(() => departmentsOf(all), [all]);
  const shown = React.useMemo(() => searchPeople(pool, query, dept), [pool, query, dept]);
  const filtered = !!query.trim() || !!dept;
  const meId = user?.employee?.id;

  const header = (
    <View style={styles.head}>
      <View style={[styles.search, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Ionicons name="search" size={18} color={colors.textTertiary} />
        <TextInput
          value={query} onChangeText={setQuery} placeholder="Search by name, code or role" placeholderTextColor={colors.textTertiary}
          accessibilityLabel="Search people" autoCorrect={false} autoCapitalize="none" returnKeyType="search" cursorColor={colors.primary}
          style={[type.body, styles.searchInput, { color: colors.text }]}
        />
        {!!query && (
          <Pressable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8} style={styles.clear}>
            <Ionicons name="close-circle" size={20} color={colors.textTertiary} />
          </Pressable>
        )}
      </View>
      {depts.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
          <Chip label="Everyone" selected={!dept} onPress={() => setDept(null)} />
          {depts.map((d) => <Chip key={d.name} label={d.name} count={d.count} selected={dept === d.name} onPress={() => setDept(dept === d.name ? null : d.name)} />)}
        </ScrollView>
      )}
      {q.isSuccess && all.length > 0 && (
        <Text variant="caption" tone="secondary" accessibilityLiveRegion="polite" style={styles.count}>
          {capped
            ? filtered ? `${shown.length} ${shown.length === 1 ? 'person' : 'people'} found` : `Showing the first ${all.length} people. Search to find anyone else.`
            : filtered ? `${shown.length} of ${all.length} people` : `${all.length} ${all.length === 1 ? 'person' : 'people'}`}
        </Text>
      )}
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {q.isLoading ? (
        <View style={styles.inner}>{header}<SkeletonList /></View>
      ) : q.isError && !q.data ? (
        <View style={styles.inner}><ErrorState message={errorMessage(q.error)} onRetry={() => void q.refetch()} /></View>
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(p) => p.id}
          ListHeaderComponent={header}
          renderItem={({ item, index }) => <Person p={item} me={item.id === meId} first={index === 0} last={index === shown.length - 1} />}
          ListEmptyComponent={all.length === 0
            ? <EmptyState icon="people-outline" title="No one in the directory yet" message="People appear here once HR adds them." />
            : <EmptyState icon="search-outline" title="No one matches" message={query.trim() ? `Nobody's name, code or role contains "${query.trim()}"${dept ? ` in ${dept}` : ''}.` : `No one in ${dept} yet.`}
                action={<Button title="Show everyone" kind="secondary" compact onPress={() => { setQuery(''); setDept(null); }} />} />}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={[styles.inner, styles.list]}
          initialNumToRender={16}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={colors.primary} colors={[colors.primary]} progressBackgroundColor={colors.card} />}
        />
      )}
    </View>
  );
}

const Person = React.memo(function Person({ p, me, first, last }: { p: DirectoryEntry; me: boolean; first: boolean; last: boolean }) {
  const { colors } = useTheme();
  const role = [p.designation, p.department].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/people/[id]', params: { id: p.id } })}
      accessibilityRole="button" accessibilityLabel={`${p.fullName}${me ? ', you' : ''}${role ? `, ${role}` : ''}`} accessibilityHint="Opens their details"
      android_ripple={Platform.OS === 'android' ? { color: colors.cardPressed, foreground: true } : undefined}
      style={({ pressed }) => [
        styles.row, { backgroundColor: colors.card },
        first && { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
        last && { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
        Platform.OS !== 'android' && pressed && { opacity: 0.7 },
      ]}
    >
      <Avatar name={p.fullName} size={44} />
      <View style={[styles.rowBody, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text numberOfLines={1}>{p.fullName}</Text>
          <Text variant="caption" tone="secondary" numberOfLines={1}>{role || p.employeeCode}</Text>
        </View>
        {me && <Badge label="You" tone="accent" />}
        <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
      </View>
    </Pressable>
  );
});

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = React.useState(value);
  React.useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

function Chip({ label, count, selected, onPress }: { label: string; count?: number; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress} hitSlop={{ top: 4, bottom: 4 }} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={count != null ? `${label}, ${count}` : label}
      style={[styles.chip, selected ? { backgroundColor: colors.primarySoft, borderColor: colors.primary } : { backgroundColor: colors.card, borderColor: colors.border }]}
    >
      <Text variant="caption" bold style={{ color: selected ? colors.primary : colors.text }}>{label}</Text>
      {count != null && <Text variant="caption" num style={{ color: selected ? colors.primary : colors.textTertiary }}>{count}</Text>}
    </Pressable>
  );
}

function SkeletonList() {
  const { colors } = useTheme();
  return (
    <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden' }}>
      {Array.from({ length: 7 }, (_, i) => (
        <View key={i} style={[styles.row, { gap: space.md }]}>
          <Skeleton height={44} width={44} style={{ borderRadius: 22 }} />
          <View style={{ flex: 1, gap: space.sm, paddingVertical: space.md }}><Skeleton height={14} width="55%" /><Skeleton height={12} width="35%" /></View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  inner: { ...readable, padding: space.lg },
  list: { paddingBottom: space.xxxl },
  head: { gap: space.md, marginBottom: space.md },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 52, borderRadius: radius.pill, borderWidth: 1, paddingLeft: space.lg, paddingRight: space.xs },
  searchInput: { flex: 1, minHeight: 48, paddingVertical: 0 },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chips: { gap: space.sm, paddingRight: space.lg },
  chip: { minHeight: 40, paddingHorizontal: space.lg, borderRadius: radius.pill, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: space.xs },
  count: { paddingHorizontal: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg, minHeight: 64, overflow: 'hidden' },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 64, paddingVertical: space.md, paddingRight: space.lg },
});
