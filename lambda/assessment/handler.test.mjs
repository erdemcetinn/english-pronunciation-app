import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createHandler } from './handler.mjs';
import { SYSTEM_PROMPT } from './prompt.mjs';

const summary = {
  sounds: [
    { id: 'ih', label: '/ɪ/', score: 40, attempts: 20, notInTurkish: true, mixedUpWith: { label: '/i/', count: 9 }, trend: 10 },
  ],
  letters: [{ id: 'E', label: 'E', score: 90, attempts: 12, avgCorrectMs: 900, mixedUpWith: null, trend: null }],
  games: [{ game: 'pairs', answers: 20, accuracy: 40 }],
  totalAnswers: 20,
};

const assessment = {
  overview: 'İyi gidiyorsun.',
  strengths: ['E harfi hızlı'],
  weaknesses: [{ sound: '/ɪ/', why: '/ɪ/ duyunca sık sık /i/ seçiyorsun.' }],
  practicePlan: [{ game: 'pairs', sounds: ['/ɪ/', '/i/'], tip: 'ship ve sheep çiftleriyle çalış.' }],
};

function fakeClient(reply) {
  const calls = [];
  const client = {
    messages: {
      parse: async (params) => {
        calls.push(params);
        if (reply instanceof Error) throw reply;
        return reply;
      },
    },
  };
  return { client, calls };
}

const ok = { stop_reason: 'end_turn', parsed_output: assessment };
const event = (body) => ({ body: typeof body === 'string' ? body : JSON.stringify(body) });
const parseBody = (res) => JSON.parse(res.body);
const silentLog = () => {};

test('valid summary returns the assessment in a success envelope', async () => {
  const { client, calls } = fakeClient(ok);
  const handler = createHandler({ client, modelId: 'model-x', log: silentLog });

  const res = await handler(event(summary));

  assert.equal(res.statusCode, 200);
  assert.deepEqual(parseBody(res), { success: true, data: assessment, error: null });
  assert.equal(calls[0].model, 'model-x');
  assert.equal(calls[0].system, SYSTEM_PROMPT);
  assert.equal(calls[0].thinking, undefined);
  assert.deepEqual(JSON.parse(calls[0].messages[0].content), summary);
});

test('lists in the answer are cut to five items', async () => {
  const many = { ...assessment, strengths: ['a', 'b', 'c', 'd', 'e', 'f'] };
  const { client } = fakeClient({ stop_reason: 'end_turn', parsed_output: many });
  const res = await createHandler({ client, modelId: 'm', log: silentLog })(event(summary));
  assert.deepEqual(parseBody(res).data.strengths, ['a', 'b', 'c', 'd', 'e']);
});

test('the prompt asks for at most five items per list', () => {
  assert.match(SYSTEM_PROMPT, /at most 5 weak points, 5 strengths and 5 practice steps/);
});

test('base64 bodies from API Gateway are decoded', async () => {
  const { client } = fakeClient(ok);
  const body = Buffer.from(JSON.stringify(summary)).toString('base64');
  const res = await createHandler({ client, modelId: 'm', log: silentLog })({ body, isBase64Encoded: true });
  assert.equal(res.statusCode, 200);
});

test('invalid JSON and bad shapes get 400, a plain message, a log line and no model call', async () => {
  for (const body of ['not json', { sounds: 'x' }, { ...summary, totalAnswers: -1 }]) {
    const logged = [];
    const { client, calls } = fakeClient(ok);
    const res = await createHandler({ client, modelId: 'm', log: (...args) => logged.push(args) })(event(body));
    assert.equal(res.statusCode, 400);
    assert.equal(parseBody(res).success, false);
    assert.match(parseBody(res).error, /veri/i);
    assert.doesNotMatch(parseBody(res).error, /expected|number|JSON/);
    assert.equal(logged.length, 1);
    assert.equal(calls.length, 0);
  }
});

test('a summary with no scored sounds or letters is rejected', async () => {
  const { client, calls } = fakeClient(ok);
  const res = await createHandler({ client, modelId: 'm', log: silentLog })(event({ ...summary, sounds: [], letters: [] }));
  assert.equal(res.statusCode, 400);
  assert.equal(calls.length, 0);
});

test('a refusal or an unfinished answer returns 502 with a friendly message', async () => {
  for (const reply of [{ stop_reason: 'refusal', parsed_output: null }, { stop_reason: 'max_tokens', parsed_output: null }]) {
    const { client } = fakeClient(reply);
    const res = await createHandler({ client, modelId: 'm', log: silentLog })(event(summary));
    assert.equal(res.statusCode, 502);
    assert.match(parseBody(res).error, /değerlendirme/i);
  }
});

test('a model error returns 502 and is logged, without leaking details', async () => {
  const logged = [];
  const { client } = fakeClient(new Error('AccessDeniedException: secret detail'));
  const res = await createHandler({ client, modelId: 'm', log: (...args) => logged.push(args) })(event(summary));
  assert.equal(res.statusCode, 502);
  assert.doesNotMatch(parseBody(res).error, /secret/);
  assert.equal(logged.length, 1);
});
