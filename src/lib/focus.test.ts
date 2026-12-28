import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  contrastKey,
  FOCUS_SHARE,
  focusedVowels,
  pickFocused,
  focusPairs,
  itemWeight,
  makePairPicker,
  MIN_WEIGHT,
  NEUTRAL_WEIGHT,
  parseFocus,
  parseFocusParam,
  poolForFocus,
  weightedPick,
} from './focus.ts';
import { pairKey, type MinimalPair } from './listening-game.ts';
import type { Attempt } from './skill-score.ts';

const right = (): Attempt => ({ isCorrect: true, at: 0 });
const wrong = (): Attempt => ({ isCorrect: false, chosen: 'x', at: 0 });
const times = <T>(n: number, make: () => T) => Array.from({ length: n }, make);

/** Deterministic random in [0, 1): a simple linear congruential generator. */
function seeded(seed = 1) {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

const pair = (a: string, b: string, contrast: [string, string]): MinimalPair => ({ a, b, contrast });

// Five pairs per contrast, so no contrast is scaled down for having few pairs.
const ihIy = Array.from({ length: 5 }, (_, i) => pair(`ship${i}`, `sheep${i}`, ['ih', 'iy']));
// Mixed order on purpose: [p, b] and [b, p] are the same contrast.
const pB = Array.from({ length: 5 }, (_, i) => pair(`pat${i}`, `bat${i}`, i % 2 ? ['p', 'b'] : ['b', 'p']));
const PAIRS = [...ihIy, ...pB];

const IPA_TO_ID = new Map([
  ['ɪ', 'ih'],
  ['i', 'iy'],
  ['eɪ', 'ey'],
  ['θ', 'th'],
]);

test('contrastKey ignores the order of the two sounds', () => {
  assert.equal(contrastKey(pair('a', 'b', ['p', 'b'])), contrastKey(pair('c', 'd', ['b', 'p'])));
});

test('itemWeight: weaker items weigh more, strong ones never drop below MIN_WEIGHT', () => {
  assert.equal(itemWeight(undefined), NEUTRAL_WEIGHT);
  assert.equal(itemWeight([right()]), NEUTRAL_WEIGHT);
  assert.equal(itemWeight(times(5, wrong)), 100);
  assert.equal(itemWeight([...times(3, right), ...times(2, wrong)]), 40);
  assert.equal(itemWeight(times(5, right)), MIN_WEIGHT);
});

test('itemWeight can use another score, e.g. the letter score', () => {
  assert.equal(itemWeight(times(5, right), () => 30), 70);
});

test('weightedPick follows the weights and returns null for an empty list', () => {
  assert.equal(weightedPick([], () => 1, Math.random), null);
  const random = seeded(7);
  const counts = { a: 0, b: 0 };
  for (let i = 0; i < 4000; i += 1) counts[weightedPick(['a', 'b'] as const, (x) => (x === 'a' ? 3 : 1), random) ?? 'a'] += 1;
  assert.ok(counts.a > counts.b * 2.5 && counts.a < counts.b * 3.5, JSON.stringify(counts));
});

test('parseFocus maps coach labels to ids, splits joined labels and drops unknowns', () => {
  assert.deepEqual(parseFocus(['/ɪ/', '/i/'], IPA_TO_ID), ['ih', 'iy']);
  assert.deepEqual(parseFocus(['/ɪ/-/i/', ' /eɪ/ '], IPA_TO_ID), ['ih', 'iy', 'ey']);
  assert.deepEqual(parseFocus(['/ɪ/', 'ɪ', '/zz/', ''], IPA_TO_ID), ['ih']);
});

test('parseFocus is case sensitive (IPA i is not the letter I)', () => {
  const letters = new Map([['I', 'I'], ['E', 'E']]);
  assert.deepEqual(parseFocus(['E', 'I', 'i'], letters), ['E', 'I']);
});

test('parseFocusParam keeps only known ids from the route param', () => {
  const known = new Set(['ih', 'iy']);
  assert.deepEqual(parseFocusParam('ih,iy', known), ['ih', 'iy']);
  assert.deepEqual(parseFocusParam('ih,evil', known), ['ih']);
  assert.deepEqual(parseFocusParam(undefined, known), []);
  assert.deepEqual(parseFocusParam(['ih'], known), ['ih']);
});

test('focusPairs keeps pairs whose both sounds are in focus', () => {
  assert.deepEqual(focusPairs(PAIRS, ['ih', 'iy']), ihIy);
});

test('focusPairs falls back to pairs containing a lone focused sound', () => {
  assert.deepEqual(focusPairs(PAIRS, ['p', 'th']), pB);
});

test('focusPairs returns all pairs when nothing matches or focus is empty', () => {
  assert.equal(focusPairs(PAIRS, ['zz']), PAIRS);
  assert.equal(focusPairs(PAIRS, []), PAIRS);
});

test('pair picker shows a weak contrast clearly more often, even when all pairs are unseen', () => {
  const weights: Record<string, number> = { ih: 100, iy: 100, p: MIN_WEIGHT, b: MIN_WEIGHT };
  const random = seeded(3);
  const pickWithin = (keys: readonly string[]) => keys[Math.floor(random() * keys.length)];
  const pick = makePairPicker(PAIRS, (id) => weights[id] ?? NEUTRAL_WEIGHT, random, pickWithin);
  const keys = PAIRS.map(pairKey);
  let weak = 0;
  let strong = 0;
  for (let i = 0; i < 3000; i += 1) {
    const key = pick(keys);
    if (ihIy.some((p) => pairKey(p) === key)) weak += 1;
    else strong += 1;
  }
  assert.ok(weak > strong * 4, `weak=${weak} strong=${strong}`);
  assert.ok(strong > 0, 'strong contrasts must still appear');
});

test('pair picker scales down contrasts that have only one or two pairs', () => {
  const lone = pair('vest', 'west', ['v', 'w']);
  const random = seeded(5);
  const pick = makePairPicker([...ihIy, lone], () => NEUTRAL_WEIGHT, random, (keys) => keys[0]);
  let loneCount = 0;
  for (let i = 0; i < 2000; i += 1) if (pick([...ihIy, lone].map(pairKey)) === pairKey(lone)) loneCount += 1;
  assert.ok(loneCount < 2000 * 0.3, `lone=${loneCount}`);
});

test('pair picker only picks among the keys it is given', () => {
  const pick = makePairPicker(PAIRS, () => NEUTRAL_WEIGHT, seeded(9), (keys) => keys[0]);
  assert.equal(pick([pairKey(pB[2])]), pairKey(pB[2]));
  assert.equal(pick([]), null);
});

test('poolForFocus picks the letter set that holds the most focused letters', () => {
  const pools = [
    { id: 'vowels', letters: ['A', 'E', 'I'] },
    { id: 'consonants', letters: ['B', 'G', 'J'] },
  ];
  assert.equal(poolForFocus(['E', 'I'], pools), 'vowels');
  assert.equal(poolForFocus(['G', 'J', 'E'], pools), 'consonants');
  assert.equal(poolForFocus(['Z'], pools), null);
});

test('focusPairs widens a contrast with too few pairs using other pairs of its sounds', () => {
  const lone = pair('vest', 'west', ['v', 'w']);
  const others = [pair('van', 'fan', ['v', 'f']), pair('wine', 'vine', ['w', 'v'])];
  const byWord = (list: readonly MinimalPair[]) => [...list].sort((x, y) => x.a.localeCompare(y.a));
  const result = focusPairs([lone, ...others, ...ihIy], ['v', 'w']);
  assert.deepEqual(byWord(result), byWord([lone, ...others]));
});

test('focusedVowels adds look-alikes to a single focused vowel, so the answer varies', () => {
  const distractors = { ih: ['iy', 'eh'], iy: ['ih', 'ey'] };
  const gameVowels = new Set(['ih', 'iy', 'eh']);
  assert.deepEqual(focusedVowels(['ih'], distractors, gameVowels), ['ih', 'iy', 'eh']);
  assert.deepEqual(focusedVowels(['ih', 'iy'], distractors, gameVowels), ['ih', 'iy']);
  assert.deepEqual(focusedVowels([], distractors, gameVowels), []);
});

test('pickFocused: focused items are the most common, but others still come up', () => {
  assert.equal(FOCUS_SHARE, 0.6);
  const random = seeded(11);
  const counts: Record<string, number> = { A: 0, E: 0, I: 0 };
  for (let i = 0; i < 3000; i += 1) counts[pickFocused(['A', 'E', 'I'], ['E'], () => 1, random) ?? 'A'] += 1;
  assert.ok(counts.E > counts.A && counts.E > counts.I, JSON.stringify(counts));
  assert.ok(counts.A > 0 && counts.I > 0, JSON.stringify(counts));
  assert.ok(counts.E > 3000 * 0.5 && counts.E < 3000 * 0.7, JSON.stringify(counts));
});

test('pickFocused uses plain weights when nothing in the pool is focused, or everything is', () => {
  const random = seeded(13);
  assert.equal(pickFocused(['A'], ['Z'], () => 1, random), 'A');
  assert.equal(pickFocused(['A'], ['A'], () => 1, random), 'A');
  assert.equal(pickFocused([], ['A'], () => 1, random), null);
});
