import { useRouter, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Assessment, AssessmentGame } from '@/lib/assessment';
import { focusParamFromLabels } from '@/lib/practice-focus';

type GamePath = '/test/pairs' | '/test/vowel' | '/test/letters-speed' | '/test/spelling';

const GAME_LINKS: Readonly<Record<AssessmentGame, { pathname: GamePath; title: string }>> = {
  pairs: { pathname: '/test/pairs', title: 'Word pairs' },
  vowel: { pathname: '/test/vowel', title: 'Find the vowel' },
  'letters-speed': { pathname: '/test/letters-speed', title: 'Letter names: speed' },
  spelling: { pathname: '/test/spelling', title: 'Spelling' },
};

/** Opens the game focused on the step's sounds or letters, when the game supports it. */
function stepHref(game: AssessmentGame, sounds: readonly string[]): Href {
  const focus = focusParamFromLabels(game, sounds);
  const { pathname } = GAME_LINKS[game];
  return focus ? { pathname, params: { focus } } : pathname;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const colors = useTheme();
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>{title}</Text>
      {children}
    </View>
  );
}

function Card({ children }: { children: ReactNode }) {
  const colors = useTheme();
  return <View style={[styles.card, { backgroundColor: colors.tile }]}>{children}</View>;
}

/** The coach's report as cards; each practice step opens its game. */
export function AssessmentReport({ assessment }: { assessment: Assessment }) {
  const colors = useTheme();
  const router = useRouter();
  const body = [styles.body, { color: colors.text }];

  return (
    <View style={styles.container}>
      <Card>
        <Text style={body}>{assessment.overview}</Text>
      </Card>

      <Section title="Güçlü yönlerin">
        {assessment.strengths.map((point) => (
          <Card key={point}>
            <Text style={body}>{point}</Text>
          </Card>
        ))}
      </Section>

      <Section title="Çalışman gerekenler">
        {assessment.weaknesses.map((weak) => (
          <Card key={weak.sound}>
            <Text style={[styles.cardTitle, { color: colors.warning }]}>{weak.sound}</Text>
            <Text style={body}>{weak.why}</Text>
          </Card>
        ))}
      </Section>

      <Section title="Çalışma planı">
        {assessment.practicePlan.map((step, index) => (
          <Card key={`${step.game}-${index}`}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {GAME_LINKS[step.game].title} · {step.sounds.join(' ')}
            </Text>
            <Text style={body}>{step.tip}</Text>
            <Pressable
              onPress={() => router.push(stepHref(step.game, step.sounds))}
              accessibilityRole="button"
              hitSlop={8}>
              <Text style={[styles.link, { color: colors.accent }]}>Oyunu aç →</Text>
            </Pressable>
          </Card>
        ))}
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.lg },
  section: { gap: Spacing.sm },
  sectionTitle: { fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  card: { padding: Spacing.md, borderRadius: Radius.md, gap: Spacing.xs },
  cardTitle: { fontSize: 17, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 22 },
  link: { fontSize: 16, fontWeight: '600', marginTop: Spacing.xs },
});
