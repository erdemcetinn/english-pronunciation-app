import { pairKey, type KeyPicker, type MinimalPair } from './listening-game.ts';
import { soundScore, type Attempt } from './skill-score.ts';

/** Weight of a sound or letter with no score yet: below weak ones, above strong ones. */
export const NEUTRAL_WEIGHT = 40;
/** Strong items still come back now and then, so they are not forgotten. */
export const MIN_WEIGHT = 15;
/** Contrasts with fewer pairs than this are scaled down (and widened when focused), so words don't repeat. */
const FULL_WEIGHT_PAIRS = 5;
/** In a focused session, this share of rounds plays a focused item; the rest keeps the answer unpredictable. */
export const FOCUS_SHARE = 0.6;

type Random = () => number;

/** The same key for [p, b] and [b, p]. */
export const contrastKey = (pair: MinimalPair) => [...pair.contrast].sort().join('|');

/** How often an item should come up: 100 minus its score, at least MIN_WEIGHT. Letters pass letterScore. */
export function itemWeight(
  attempts: readonly Attempt[] | undefined,
  scoreOf: (attempts: readonly Attempt[]) => number | null = soundScore,
): number {
  const score = attempts ? scoreOf(attempts) : null;
  return score === null ? NEUTRAL_WEIGHT : Math.max(100 - score, MIN_WEIGHT);
}

/** Picks one item with probability proportional to its weight; null for an empty list. */
export function weightedPick<T>(items: readonly T[], weightOf: (item: T) => number, random: Random): T | null {
  const weights = items.map(weightOf);
  const total = weights.reduce((sum, w) => sum + w, 0);
  if (items.length === 0 || total <= 0) return items[0] ?? null;
  let threshold = random() * total;
  for (let i = 0; i < items.length; i += 1) {
    threshold -= weights[i];
    if (threshold < 0) return items[i];
  }
  return items[items.length - 1];
}

/**
 * Turns coach labels ("/ɪ/", "/ɪ/-/i/", "E") into known ids, in order, without repeats.
 * `lookup` maps a symbol (IPA or letter) to its id. Case sensitive: IPA "i" is not the letter "I".
 */
export function parseFocus(labels: readonly string[], lookup: ReadonlyMap<string, string>): string[] {
  const ids = labels
    .flatMap((label) => label.split(/[\s/,|·-]+/))
    .map((token) => lookup.get(token))
    .filter((id): id is string => id !== undefined);
  return [...new Set(ids)];
}

/** Reads the `focus` route param ("ih,iy"); keeps only known ids. */
export function parseFocusParam(param: string | string[] | undefined, known: ReadonlySet<string>): string[] {
  const raw = Array.isArray(param) ? param.join(',') : (param ?? '');
  return [...new Set(raw.split(',').filter((id) => known.has(id)))];
}

/**
 * Pairs for a focused session: those whose both sounds are in focus, plus, for a focused sound
 * with no such pair (or when there are too few), every pair that contains it. All pairs when nothing matches.
 */
export function focusPairs(pairs: readonly MinimalPair[], focus: readonly string[]): readonly MinimalPair[] {
  if (focus.length === 0) return pairs;
  const inFocus = new Set(focus);
  const both = pairs.filter((p) => p.contrast.every((id) => inFocus.has(id)));
  // Too few pairs (v/w has one): widen with other pairs of the focused sounds.
  const covered = new Set(both.length >= FULL_WEIGHT_PAIRS ? both.flatMap((p) => p.contrast) : []);
  const lone = focus.filter((id) => !covered.has(id));
  const extra = pairs.filter((p) => !both.includes(p) && p.contrast.some((id) => lone.includes(id)));
  const result = [...both, ...extra];
  return result.length > 0 ? result : pairs;
}

/**
 * A pair picker for nextRound: first a contrast, weighted by its weaker sound (and scaled down
 * when it has few pairs), then `pickWithin` (e.g. unseen first) among that contrast's pairs.
 */
export function makePairPicker(
  pairs: readonly MinimalPair[],
  soundWeight: (id: string) => number,
  random: Random,
  pickWithin: KeyPicker,
): KeyPicker {
  const pairByKey = new Map(pairs.map((p) => [pairKey(p), p]));
  const pairCount = new Map<string, number>();
  for (const p of pairs) pairCount.set(contrastKey(p), (pairCount.get(contrastKey(p)) ?? 0) + 1);

  const contrastWeight = (contrast: string) => {
    const [a, b] = contrast.split('|');
    const scale = Math.min(1, (pairCount.get(contrast) ?? 1) / FULL_WEIGHT_PAIRS);
    return Math.max(soundWeight(a), soundWeight(b)) * scale;
  };

  return (keys) => {
    const byContrast = new Map<string, string[]>();
    for (const key of keys) {
      const p = pairByKey.get(key);
      if (!p) continue;
      byContrast.set(contrastKey(p), [...(byContrast.get(contrastKey(p)) ?? []), key]);
    }
    const contrast = weightedPick([...byContrast.keys()], contrastWeight, random);
    return contrast ? pickWithin(byContrast.get(contrast) ?? []) : null;
  };
}

/** The letter set that holds the most focused letters, or null if none holds any. */
export function poolForFocus<Id extends string>(
  focus: readonly string[],
  pools: readonly { id: Id; letters: readonly string[] }[],
): Id | null {
  let best: { id: Id; hits: number } | null = null;
  for (const pool of pools) {
    const hits = focus.filter((l) => pool.letters.includes(l)).length;
    if (hits > 0 && (!best || hits > best.hits)) best = { id: pool.id, hits };
  }
  return best?.id ?? null;
}

/**
 * Target vowels for a focused session. One focused vowel gets its look-alikes added,
 * otherwise the answer would always be the same.
 */
export function focusedVowels(
  focus: readonly string[],
  distractors: Readonly<Record<string, readonly string[]>>,
  gameVowels: ReadonlySet<string>,
): string[] {
  const focused = focus.filter((id) => gameVowels.has(id));
  if (focused.length !== 1) return focused;
  return [...new Set([focused[0], ...(distractors[focused[0]] ?? []).filter((id) => gameVowels.has(id))])];
}

/**
 * Picks a focused item in FOCUS_SHARE of rounds and another item otherwise (both by weight),
 * so a focused session drills its items without giving the answer away.
 */
export function pickFocused<T>(
  pool: readonly T[],
  focus: readonly T[],
  weightOf: (item: T) => number,
  random: Random,
): T | null {
  const focused = pool.filter((item) => focus.includes(item));
  const others = pool.filter((item) => !focus.includes(item));
  if (focused.length === 0 || others.length === 0) return weightedPick(pool, weightOf, random);
  return weightedPick(random() < FOCUS_SHARE ? focused : others, weightOf, random);
}
