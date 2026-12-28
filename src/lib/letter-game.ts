type Random = () => number;
type Shuffle = <T>(items: readonly T[]) => T[];

export interface LetterRound {
  /** The letter whose name is played (speed mode) or shown (sound mode). */
  target: string;
  /** Target plus distractors, in screen order. */
  options: string[];
}

interface LetterRoundInput {
  pool: readonly string[];
  optionCount: number;
  shuffle: Shuffle;
  random: Random;
  /** Chooses the target, e.g. focused or weak letters; options still come from the whole pool. */
  pickTarget?: (pool: readonly string[]) => string | null;
}

/**
 * Picks a random target and up to optionCount distinct options.
 * Repeats are allowed on purpose: with only 3 letters, "never the previous one" would give answers away.
 */
export function nextLetterRound({ pool, optionCount, shuffle, random, pickTarget }: LetterRoundInput): LetterRound {
  const target = pickTarget?.(pool) ?? pool[Math.floor(random() * pool.length)];
  const distractors = shuffle(pool.filter((l) => l !== target)).slice(0, optionCount - 1);
  return { target, options: shuffle([target, ...distractors]) };
}

export interface TimeSummary {
  average: number | null;
  best: number | null;
}

/** Average and best reaction time in ms (only correct answers should be passed in). */
export function summarizeTimes(times: readonly number[]): TimeSummary {
  if (times.length === 0) return { average: null, best: null };
  const total = times.reduce((sum, t) => sum + t, 0);
  return { average: Math.round(total / times.length), best: Math.min(...times) };
}
