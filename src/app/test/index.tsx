import { useRouter, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const GAMES: readonly { href: Href; emoji: string; title: string; description: string }[] = [
  { href: '/test/assessment', emoji: '🧑‍🏫', title: 'AI coach', description: 'Get a report on your strong and weak sounds, and what to practice next' },
  { href: '/test/pairs', emoji: '👂', title: 'Word pairs', description: 'Hear a word and pick it: ship or sheep?' },
  { href: '/test/vowel', emoji: '🔤', title: 'Find the vowel', description: 'Hear a word and fill in its missing vowel: /ʃ_p/' },
  { href: '/test/letters-speed', emoji: '⚡', title: 'Letter names: speed', description: 'Hear a letter name (A, E, I or B, C, G, J, R…) and tap it fast' },
  { href: '/test/spelling', emoji: '✍️', title: 'Spelling', description: 'Hear a word spelled letter by letter and type it' },
];

export default function TestMenuScreen() {
  const colors = useTheme();
  const router = useRouter();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.container}>
      {GAMES.map((game) => (
        <Pressable
          key={game.title}
          onPress={() => router.push(game.href)}
          style={({ pressed }) => [styles.card, { backgroundColor: pressed ? colors.tilePressed : colors.tile }]}>
          <View style={styles.titleRow}>
            {/* Decorative: the title already says it, so screen readers skip the emoji. */}
            <Text style={styles.emoji} accessible={false} importantForAccessibility="no">
              {game.emoji}
            </Text>
            <Text style={[styles.title, { color: colors.text }]}>{game.title}</Text>
          </View>
          <Text style={[styles.description, { color: colors.textSecondary }]}>{game.description}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.md, gap: Spacing.md },
  card: { padding: Spacing.lg, borderRadius: Radius.lg, gap: Spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  emoji: { fontSize: 22 },
  title: { fontSize: 20, fontWeight: '700' },
  description: { fontSize: 15 },
});
