import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildProgressSummary, MAX_REACTION_MS, TREND_MIN_ATTEMPTS } from './progress-summary.ts';
import type { Attempt } from './skill-score.ts';

const right = (extra: Partial<Attempt> = {}): Attempt => ({ isCorrect: true, at: 0, ...extra });
const wrong = (chosen: string, extra: Partial<Attempt> = {}): Attempt => ({ isCorrect: false, chosen, at: 0, ...extra });
const times = <T>(n: number, make: () => T) => Array.from({ length: n }, make);

const soundInfo = {
  ih: { label: '/ɪ/', notInTurkish: true },
  iy: { label: '/i/', notInTurkish: false },
};
const empty = { sounds: {}, letters: {}, games: {} };

test('sounds use IPA labels, scores and the most common mix-up by label', () => {
  const summary = buildProgressSummary(
    { ...empty, sounds: { ih: [right(), right(), right(), wrong('iy'), wrong('iy')] } },
    soundInfo,
  );
  assert.deepEqual(summary.sounds, [
    { id: 'ih', label: '/ɪ/', score: 60, attempts: 5, notInTurkish: true, mixedUpWith: { label: '/i/', count: 2 }, trend: null },
  ]);
});

test('items under the minimum attempts are left out, weakest come first', () => {
  const summary = buildProgressSummary(
    {
      ...empty,
      sounds: {
        iy: times(5, () => right()),
        ih: [...times(4, () => right()), wrong('iy')],
        uh: [right()],
      },
    },
    soundInfo,
  );
  assert.deepEqual(summary.sounds.map((s) => s.id), ['ih', 'iy']);
});

test('trend compares the newer half with the older half, in percentage points', () => {
  const improving = [...times(5, () => wrong('iy')), ...times(5, () => right())];
  const summary = buildProgressSummary({ ...empty, sounds: { ih: improving } }, soundInfo);
  assert.equal(TREND_MIN_ATTEMPTS, 10);
  assert.equal(summary.sounds[0].trend, 100);
});

test('letters carry score and average correct reaction time', () => {
  const summary = buildProgressSummary(
    { ...empty, letters: { E: times(5, () => right({ ms: 800 })) } },
    soundInfo,
  );
  assert.deepEqual(summary.letters, [
    { id: 'E', label: 'E', score: 100, attempts: 5, avgCorrectMs: 800, mixedUpWith: null, trend: null },
  ]);
});

test('games report answer count and accuracy, total sums them', () => {
  const summary = buildProgressSummary(
    { ...empty, games: { pairs: { ih: [right(), wrong('iy')], iy: [right(), right()] } } },
    soundInfo,
  );
  assert.deepEqual(summary.games, [{ game: 'pairs', answers: 4, accuracy: 75 }]);
  assert.equal(summary.totalAnswers, 4);
});

test('unknown sound ids fall back to the id as label', () => {
  const summary = buildProgressSummary({ ...empty, sounds: { zz: times(5, () => right()) } }, soundInfo);
  assert.equal(summary.sounds[0].label, 'zz');
  assert.equal(summary.sounds[0].notInTurkish, false);
});

test('reaction times over MAX_REACTION_MS (player looked away) are left out of the average', () => {
  const attempts = [...times(4, () => right({ ms: 1000 })), right({ ms: 95_000 })];
  const summary = buildProgressSummary({ ...empty, letters: { E: attempts } }, soundInfo);
  assert.equal(MAX_REACTION_MS, 10_000);
  assert.equal(summary.letters[0].avgCorrectMs, 1000);
});
