import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  answersUntilNextAssessment,
  MIN_NEW_ANSWERS,
  parseAssessmentResponse,
  requestAssessment,
  type Assessment,
} from './assessment.ts';
import type { ProgressSummary } from './progress-summary.ts';

const assessment: Assessment = {
  overview: 'İyi gidiyorsun.',
  strengths: ['/s/ çok iyi'],
  weaknesses: [{ sound: '/ɪ/', why: '/i/ ile karışıyor.' }],
  practicePlan: [{ game: 'pairs', sounds: ['/ɪ/', '/i/'], tip: 'ship ve sheep.' }],
};
const summary: ProgressSummary = { sounds: [], letters: [], games: [], totalAnswers: 60 };
const config = { url: 'https://api.example/assessment', apiKey: 'key-1' };

const jsonResponse = (status: number, body: unknown) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

test('parseAssessmentResponse accepts a valid success envelope', () => {
  assert.deepEqual(parseAssessmentResponse({ success: true, data: assessment, error: null }), { ok: true, assessment });
});

test('parseAssessmentResponse passes on the server error message', () => {
  assert.deepEqual(parseAssessmentResponse({ success: false, data: null, error: 'Sunucu hatası' }), {
    ok: false,
    error: 'Sunucu hatası',
  });
});

test('parseAssessmentResponse rejects malformed data and unknown games', () => {
  const badGame = { ...assessment, practicePlan: [{ game: 'chess', sounds: [], tip: '' }] };
  for (const body of [null, 'x', { success: true, data: { overview: 1 } }, { success: true, data: badGame }]) {
    const result = parseAssessmentResponse(body);
    assert.equal(result.ok, false);
  }
});

test('answersUntilNextAssessment counts down from MIN_NEW_ANSWERS since the last report', () => {
  assert.equal(MIN_NEW_ANSWERS, 50);
  assert.equal(answersUntilNextAssessment(30, 0), 20);
  assert.equal(answersUntilNextAssessment(120, 60), 0);
  assert.equal(answersUntilNextAssessment(200, 60), 0);
});

test('requestAssessment posts the summary with the API key', async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchFn = async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return jsonResponse(200, { success: true, data: assessment, error: null });
  };

  const result = await requestAssessment(summary, config, fetchFn);

  assert.deepEqual(result, { ok: true, assessment });
  assert.equal(calls[0].url, config.url);
  assert.equal(calls[0].init.method, 'POST');
  assert.deepEqual(calls[0].init.headers, { 'content-type': 'application/json', 'x-api-key': 'key-1' });
  assert.deepEqual(JSON.parse(String(calls[0].init.body)), summary);
});

test('requestAssessment explains the daily limit on 429', async () => {
  const result = await requestAssessment(summary, config, async () => jsonResponse(429, { message: 'Limit Exceeded' }));
  assert.equal(result.ok, false);
  assert.match(result.ok ? '' : result.error, /hakkın doldu/i);
});

test('requestAssessment turns network failures into a friendly error', async () => {
  const result = await requestAssessment(summary, config, async () => {
    throw new TypeError('Network request failed');
  });
  assert.equal(result.ok, false);
  assert.match(result.ok ? '' : result.error, /bağlan/i);
});

test('requestAssessment fails clearly when the app is not configured', async () => {
  const result = await requestAssessment(summary, { url: undefined, apiKey: undefined }, async () => {
    throw new Error('should not be called');
  });
  assert.equal(result.ok, false);
});
