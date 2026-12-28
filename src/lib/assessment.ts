import type { ProgressSummary } from './progress-summary.ts';

/** A new report unlocks after this many answers since the last one. */
export const MIN_NEW_ANSWERS = 30;
/** API Gateway stops at 29 s; leave room for the network. */
const REQUEST_TIMEOUT_MS = 35_000;

export const ASSESSMENT_GAMES = ['pairs', 'vowel', 'letters-speed', 'spelling'] as const;
export type AssessmentGame = (typeof ASSESSMENT_GAMES)[number];

export interface Assessment {
  overview: string;
  strengths: string[];
  weaknesses: { sound: string; why: string }[];
  practicePlan: { game: AssessmentGame; sounds: string[]; tip: string }[];
}

export type AssessmentResult = { ok: true; assessment: Assessment } | { ok: false; error: string };

export interface AssessmentConfig {
  url: string | undefined;
  apiKey: string | undefined;
}

type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

const ERRORS = {
  generic: 'Değerlendirme alınamadı. Biraz sonra tekrar dene.',
  network: 'Sunucuya bağlanılamadı. İnternet bağlantını kontrol et.',
  dailyLimit: 'Bugünkü değerlendirme hakkın doldu. Yarın tekrar dene.',
  notConfigured: 'AI coach ayarlanmamış. Kendi AWS hesabını bağlamak için README’deki "Run it yourself" bölümüne bak.',
} as const;

const isString = (v: unknown): v is string => typeof v === 'string';
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(isString);
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

export function isAssessment(v: unknown): v is Assessment {
  if (!isObject(v) || !isString(v.overview) || !isStringArray(v.strengths)) return false;
  const weaknessesOk =
    Array.isArray(v.weaknesses) && v.weaknesses.every((w) => isObject(w) && isString(w.sound) && isString(w.why));
  const planOk =
    Array.isArray(v.practicePlan) &&
    v.practicePlan.every(
      (p) =>
        isObject(p) &&
        (ASSESSMENT_GAMES as readonly unknown[]).includes(p.game) &&
        isStringArray(p.sounds) &&
        isString(p.tip),
    );
  return weaknessesOk && planOk;
}

/** Checks the server's { success, data, error } envelope; never trusts its shape. */
export function parseAssessmentResponse(body: unknown): AssessmentResult {
  if (!isObject(body)) return { ok: false, error: ERRORS.generic };
  if (body.success === true && isAssessment(body.data)) return { ok: true, assessment: body.data };
  return { ok: false, error: body.success === false && isString(body.error) ? body.error : ERRORS.generic };
}

export function answersUntilNextAssessment(totalAnswers: number, totalAtLastReport: number): number {
  return Math.max(0, MIN_NEW_ANSWERS - (totalAnswers - totalAtLastReport));
}

/** Sends the summary to the assessment API. Never throws; every failure becomes a readable message. */
export async function requestAssessment(
  summary: ProgressSummary,
  { url, apiKey }: AssessmentConfig,
  fetchFn: FetchFn = fetch,
): Promise<AssessmentResult> {
  if (!url || !apiKey) return { ok: false, error: ERRORS.notConfigured };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetchFn(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': apiKey },
      body: JSON.stringify(summary),
      signal: controller.signal,
    });
    if (response.status === 429) return { ok: false, error: ERRORS.dailyLimit };
    return parseAssessmentResponse(await response.json().catch(() => null));
  } catch (error) {
    console.warn('Assessment request failed', error);
    return { ok: false, error: ERRORS.network };
  } finally {
    clearTimeout(timer);
  }
}
