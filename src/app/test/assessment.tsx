import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AssessmentReport } from '@/components/assessment-report';
import { Radius, Spacing } from '@/constants/theme';
import { PHONEMES } from '@/data/phonemes';
import { useTheme } from '@/hooks/use-theme';
import { answersUntilNextAssessment, requestAssessment } from '@/lib/assessment';
import { loadLastAssessment, saveAssessment, type SavedAssessment } from '@/lib/assessment-store';
import { buildProgressSummary, type SoundInfo } from '@/lib/progress-summary';
import { useProgressLogs } from '@/lib/skill-store';

const SOUND_INFO: Readonly<Record<string, SoundInfo>> = Object.fromEntries(
  PHONEMES.map((p) => [p.id, { label: `/${p.ipa}/`, notInTurkish: p.notInTurkish }]),
);

const CONFIG = {
  url: process.env.EXPO_PUBLIC_ASSESSMENT_URL,
  apiKey: process.env.EXPO_PUBLIC_ASSESSMENT_API_KEY,
};

const formatDate = (ms: number) => new Date(ms).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });

export default function AssessmentScreen() {
  const colors = useTheme();
  const logs = useProgressLogs();
  const summary = useMemo(() => buildProgressSummary(logs, SOUND_INFO), [logs]);

  const [saved, setSaved] = useState<SavedAssessment | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void loadLastAssessment().then(setSaved);
  }, []);

  const hasScores = summary.sounds.length + summary.letters.length > 0;
  const remaining = answersUntilNextAssessment(summary.totalAnswers, saved?.totalAnswers ?? 0);
  const canRequest = hasScores && remaining === 0 && !isLoading;

  async function handleRequest() {
    setIsLoading(true);
    setError(null);
    const result = await requestAssessment(summary, CONFIG);
    setIsLoading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const next = { assessment: result.assessment, totalAnswers: summary.totalAnswers, at: Date.now() };
    setSaved(next);
    void saveAssessment(next);
  }

  const hint = !hasScores
    ? 'Önce oyunlarda biraz cevap ver. Bir sesin puanı 5 cevaptan sonra çıkar.'
    : remaining > 0
      ? `Yeni değerlendirme için ${remaining} cevap daha ver.`
      : 'Cevaplarına göre güçlü ve zayıf yönlerini çıkarır, ne çalışacağını söyler.';

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}>
      <View style={styles.top}>
        <Text style={[styles.hint, { color: colors.textSecondary }]}>{hint}</Text>
        <Pressable
          onPress={handleRequest}
          disabled={!canRequest}
          accessibilityRole="button"
          style={[styles.button, { backgroundColor: colors.accent, opacity: canRequest ? 1 : 0.4 }]}>
          {isLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Değerlendirme al</Text>}
        </Pressable>
        {isLoading && (
          <Text style={[styles.hint, { color: colors.textSecondary }]}>Hazırlanıyor, 15-20 saniye sürebilir.</Text>
        )}
        {error && <Text style={[styles.hint, { color: colors.warning }]}>{error}</Text>}
      </View>

      {saved && (
        <View style={styles.report}>
          <Text style={[styles.date, { color: colors.textSecondary }]}>
            {formatDate(saved.at)} · {saved.totalAnswers} cevaba göre
          </Text>
          <AssessmentReport assessment={saved.assessment} />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.md, gap: Spacing.lg },
  top: { gap: Spacing.sm },
  hint: { fontSize: 15, textAlign: 'center' },
  button: { paddingVertical: Spacing.md, borderRadius: Radius.md, alignItems: 'center', minHeight: 52, justifyContent: 'center' },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  report: { gap: Spacing.sm },
  date: { fontSize: 13, textAlign: 'center' },
});
