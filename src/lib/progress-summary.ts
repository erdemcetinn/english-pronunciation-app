import {
  averageCorrectMs,
  letterScore,
  soundScore,
  topConfusion,
  type Attempt,
  type AttemptLog,
} from './skill-score.ts';

/** A trend needs this many answers, so each half has enough to compare. */
export const TREND_MIN_ATTEMPTS = 10;
/** A slower answer means the player looked away, not a real reaction time. */
export const MAX_REACTION_MS = 10_000;

export interface SoundInfo {
  /** IPA shown to the reader, e.g. /ɪ/. */
  label: string;
  notInTurkish: boolean;
}

export interface ItemSummary {
  id: string;
  label: string;
  score: number;
  attempts: number;
  mixedUpWith: { label: string; count: number } | null;
  /** Newer half accuracy minus older half, in percentage points; null when too few answers. */
  trend: number | null;
  notInTurkish?: boolean;
  avgCorrectMs?: number | null;
}

export interface GameSummary {
  game: string;
  answers: number;
  accuracy: number | null;
}

/** Small, already scored picture of the player's progress, ready to send for an assessment. */
export interface ProgressSummary {
  sounds: ItemSummary[];
  letters: ItemSummary[];
  games: GameSummary[];
  totalAnswers: number;
}

export interface ProgressLogs {
  sounds: AttemptLog;
  letters: AttemptLog;
  games: Readonly<Record<string, AttemptLog>>;
}

const percentCorrect = (attempts: readonly Attempt[]) =>
  Math.round((attempts.filter((a) => a.isCorrect).length / attempts.length) * 100);

function trend(attempts: readonly Attempt[]): number | null {
  if (attempts.length < TREND_MIN_ATTEMPTS) return null;
  const middle = Math.floor(attempts.length / 2);
  return percentCorrect(attempts.slice(middle)) - percentCorrect(attempts.slice(0, middle));
}

function summarizeItems(
  log: AttemptLog,
  score: (attempts: readonly Attempt[]) => number | null,
  labelOf: (id: string) => string,
  extraFor: (id: string, attempts: readonly Attempt[]) => Partial<ItemSummary>,
): ItemSummary[] {
  const items = Object.entries(log).flatMap(([id, attempts]) => {
    const itemScore = score(attempts);
    if (itemScore === null) return [];
    const confusion = topConfusion(attempts);
    return [
      {
        id,
        label: labelOf(id),
        score: itemScore,
        attempts: attempts.length,
        ...extraFor(id, attempts),
        mixedUpWith: confusion ? { label: labelOf(confusion.id), count: confusion.count } : null,
        trend: trend(attempts),
      },
    ];
  });
  return [...items].sort((a, b) => a.score - b.score);
}

function summarizeGame(game: string, log: AttemptLog): GameSummary {
  const all = Object.values(log).flat();
  return { game, answers: all.length, accuracy: all.length === 0 ? null : percentCorrect(all) };
}

/** Turns raw answer logs into scored, sorted (weakest first) summaries. Pure, no I/O. */
export function buildProgressSummary(
  logs: ProgressLogs,
  soundInfo: Readonly<Record<string, SoundInfo>>,
): ProgressSummary {
  const soundLabel = (id: string) => soundInfo[id]?.label ?? id;
  const soundExtra = (id: string) => ({ notInTurkish: soundInfo[id]?.notInTurkish ?? false });
  const letterExtra = (_id: string, attempts: readonly Attempt[]) => ({
    avgCorrectMs: averageCorrectMs(attempts.filter((a) => a.ms === undefined || a.ms <= MAX_REACTION_MS)),
  });

  const games = Object.entries(logs.games).map(([game, log]) => summarizeGame(game, log));
  return {
    sounds: summarizeItems(logs.sounds, soundScore, soundLabel, soundExtra),
    letters: summarizeItems(logs.letters, letterScore, (id) => id, letterExtra),
    games,
    totalAnswers: games.reduce((sum, g) => sum + g.answers, 0),
  };
}
