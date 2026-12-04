import * as React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/ui/kit';
import { space, useTheme } from '@/ui/theme';

/** What each point on the 1 to 5 scale means, said the same way everywhere ratings show. */
export const RATING_MEANING = ['', 'Needs improvement', 'Below expectations', 'Meets expectations', 'Exceeds expectations', 'Outstanding'] as const;

const AMBER = { light: '#B45309', dark: '#F5A524' };

/** A rating as a star and its number (ratings can be halves, 3.5); a dash when there is none yet. */
export function Stars({ value, label }: { value: number | null | undefined; label?: string }) {
  const { colors, dark } = useTheme();
  const has = value != null && value > 0;
  return (
    <View style={styles.inline} accessible accessibilityLabel={`${label ? `${label}: ` : ''}${has ? `${value} out of 5` : 'not rated yet'}`}>
      {!!label && <Text variant="caption" tone="secondary">{label}</Text>}
      <Ionicons name={has ? 'star' : 'star-outline'} size={14} color={has ? (dark ? AMBER.dark : AMBER.light) : colors.textTertiary} />
      <Text variant="caption" bold={has} tone={has ? 'primary' : 'tertiary'} num>{has ? value : '-'}</Text>
    </View>
  );
}

/** Five stars to tap, 48 dp each, with the meaning of the chosen point under them. */
export function RatingInput({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const { colors, dark } = useTheme();
  const amber = dark ? AMBER.dark : AMBER.light;
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="caption" tone="secondary" bold>{label}</Text>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => onChange(n)} accessibilityRole="radio" accessibilityState={{ checked: value === n }}
            accessibilityLabel={`${n} of 5, ${RATING_MEANING[n]}`} hitSlop={2} style={styles.star}>
            <Ionicons name={n <= value ? 'star' : 'star-outline'} size={32} color={n <= value ? amber : colors.textTertiary} />
          </Pressable>
        ))}
      </View>
      <Text variant="caption" tone={value ? 'secondary' : 'tertiary'}>{value ? RATING_MEANING[value] : 'Tap a star'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  row: { flexDirection: 'row', gap: space.xs },
  star: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
