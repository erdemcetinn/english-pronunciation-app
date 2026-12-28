import { z } from 'zod';

export const GAMES = ['pairs', 'vowel', 'letters-speed', 'spelling'];

// Generous upper bounds: the app has ~40 sounds, 26 letters and 4 games.
const MAX_SOUNDS = 60;
const MAX_LETTERS = 26;
const MAX_LABEL = 12;
const MAX_ANSWERS = 1_000_000;

const label = z.string().min(1).max(MAX_LABEL);
const percent = z.number().int().min(0).max(100);

const item = z.object({
  id: label,
  label,
  score: percent,
  attempts: z.number().int().min(1).max(MAX_ANSWERS),
  mixedUpWith: z.object({ label, count: z.number().int().min(1) }).nullable(),
  trend: z.number().int().min(-100).max(100).nullable(),
  notInTurkish: z.boolean().optional(),
  avgCorrectMs: z.number().int().min(0).max(60_000).nullable().optional(),
});

/** What the app sends: the output of buildProgressSummary. */
export const progressSummarySchema = z
  .object({
    sounds: z.array(item).max(MAX_SOUNDS),
    letters: z.array(item).max(MAX_LETTERS),
    games: z
      .array(z.object({ game: z.enum(GAMES), answers: z.number().int().min(0).max(MAX_ANSWERS), accuracy: percent.nullable() }))
      .max(GAMES.length),
    totalAnswers: z.number().int().min(0).max(MAX_ANSWERS),
  })
  .refine((s) => s.sounds.length + s.letters.length > 0, { message: 'No scored sounds or letters yet' });

/** What Claude must answer with; the app renders each field as a card. */
export const assessmentSchema = z.object({
  overview: z.string(),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.object({ sound: z.string(), why: z.string() })),
  practicePlan: z.array(z.object({ game: z.enum(GAMES), sounds: z.array(z.string()), tip: z.string() })),
});
