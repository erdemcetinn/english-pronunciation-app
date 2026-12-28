import { CONSONANT_SET_LETTERS, VOWEL_LETTERS } from '@/data/letters';
import { getPhonemeById, PHONEMES } from '@/data/phonemes';
import { itemWeight, parseFocus } from '@/lib/focus';
import { letterScore } from '@/lib/skill-score';
import { getSkillLog, type GameId } from '@/lib/skill-store';

const IPA_TO_SOUND_ID: ReadonlyMap<string, string> = new Map(PHONEMES.map((p) => [p.ipa, p.id]));
const ALL_LETTERS = [...new Set([...VOWEL_LETTERS, ...CONSONANT_SET_LETTERS])];
const LETTER_LOOKUP: ReadonlyMap<string, string> = new Map(ALL_LETTERS.map((l) => [l, l]));

export const SOUND_IDS: ReadonlySet<string> = new Set(PHONEMES.map((p) => p.id));
export const LETTER_IDS: ReadonlySet<string> = new Set(ALL_LETTERS);

/** Games that can open focused on a few sounds or letters (not Spelling). */
const FOCUS_LOOKUP: Partial<Record<GameId, ReadonlyMap<string, string>>> = {
  pairs: IPA_TO_SOUND_ID,
  vowel: IPA_TO_SOUND_ID,
  'letters-speed': LETTER_LOOKUP,
};

/** Route param for a game focused on these ids, or undefined when the game has no focus mode. */
export function focusParam(game: GameId, ids: readonly string[]): string | undefined {
  return FOCUS_LOOKUP[game] && ids.length > 0 ? ids.join(',') : undefined;
}

/** Route param from the coach's labels ("/ɪ/", "E"); undefined when none are recognized. */
export function focusParamFromLabels(game: GameId, labels: readonly string[]): string | undefined {
  const lookup = FOCUS_LOOKUP[game];
  return lookup ? focusParam(game, parseFocus(labels, lookup)) : undefined;
}

/** Text for the focus line, e.g. "/ɪ/ · /i/" or "E · I". */
export function focusLabel(ids: readonly string[]): string {
  return ids.map((id) => (SOUND_IDS.has(id) ? `/${getPhonemeById(id)?.ipa ?? id}/` : id)).join(' · ');
}

/** Current weight of a sound: weak sounds come up more often. */
export const soundWeightNow = (id: string) => itemWeight(getSkillLog('sounds')[id]);

/** Current weight of a letter, from its speed-and-accuracy score. */
export const letterWeightNow = (letter: string) => itemWeight(getSkillLog('letters')[letter], letterScore);
