import AsyncStorage from '@react-native-async-storage/async-storage';

import { isAssessment, type Assessment } from '@/lib/assessment';

const STORAGE_KEY = 'assessment:v1';

export interface SavedAssessment {
  assessment: Assessment;
  /** Total answers when the report was made, to know when the next one unlocks. */
  totalAnswers: number;
  at: number;
}

function isSavedAssessment(value: unknown): value is SavedAssessment {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return isAssessment(v.assessment) && typeof v.totalAnswers === 'number' && typeof v.at === 'number';
}

/** The last report, or null if none was saved or it can't be read. */
export async function loadLastAssessment(): Promise<SavedAssessment | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return isSavedAssessment(parsed) ? parsed : null;
  } catch (error) {
    console.warn('Could not load the last assessment', error);
    return null;
  }
}

export async function saveAssessment(saved: SavedAssessment): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch (error) {
    console.warn('Could not save the assessment', error);
  }
}
