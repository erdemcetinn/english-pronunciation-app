import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { focusLabel } from '@/lib/practice-focus';

/** Shows which sounds a focused session drills, with a way back to all of them. */
export function FocusBanner({ ids, allLabel }: { ids: readonly string[]; allLabel: string }) {
  const colors = useTheme();
  const router = useRouter();
  if (ids.length === 0) return null;
  return (
    <View style={[styles.banner, { backgroundColor: colors.tile }]}>
      <Text style={[styles.text, { color: colors.text }]}>🎯 Focus: {focusLabel(ids)}</Text>
      <Pressable onPress={() => router.setParams({ focus: '' })} accessibilityRole="button" hitSlop={8}>
        <Text style={[styles.link, { color: colors.accent }]}>{allLabel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    alignSelf: 'stretch',
  },
  text: { fontSize: 15, fontWeight: '600' },
  link: { fontSize: 15, fontWeight: '600' },
});
