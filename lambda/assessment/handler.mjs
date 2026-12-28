import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';

import { SYSTEM_PROMPT } from './prompt.mjs';
import { assessmentSchema, progressSummarySchema } from './schemas.mjs';

const MAX_TOKENS = 16_000;
const MAX_LIST_ITEMS = 5;
// No thinking: the app already computed the numbers, and thinking pushed Opus 4.6
// past API Gateway's 29 s limit (measured ~17 s without it).
const EFFORT = 'medium';

const FAILED_MESSAGE = 'Şu an değerlendirme hazırlanamadı. Biraz sonra tekrar dene.';
const INVALID_MESSAGE = 'Uygulamadan gelen veri okunamadı. Uygulamayı güncelleyip tekrar dene.';

const respond = (statusCode, data, error = null) => ({
  statusCode,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ success: error === null, data, error }),
});

function readSummary(event) {
  const raw = event?.isBase64Encoded ? Buffer.from(event.body ?? '', 'base64').toString('utf8') : event?.body;
  let json;
  try {
    json = JSON.parse(raw ?? '');
  } catch {
    return { error: 'Body must be JSON' };
  }
  const result = progressSummarySchema.safeParse(json);
  if (result.success) return { summary: result.data };
  const issue = result.error.issues[0];
  return { error: issue ? `${issue.path.join('.')}: ${issue.message}` : 'Invalid summary' };
}

const trimLists = (a) => ({
  ...a,
  strengths: a.strengths.slice(0, MAX_LIST_ITEMS),
  weaknesses: a.weaknesses.slice(0, MAX_LIST_ITEMS),
  practicePlan: a.practicePlan.slice(0, MAX_LIST_ITEMS),
});

/** Builds the Lambda handler; the client is injected so tests never call Bedrock. */
export function createHandler({ client, modelId, log = console.error }) {
  return async function handler(event) {
    const { summary, error } = readSummary(event);
    if (error) {
      log('Invalid summary', { error });
      return respond(400, null, INVALID_MESSAGE);
    }

    try {
      const response = await client.messages.parse({
        model: modelId,
        max_tokens: MAX_TOKENS,
        system: SYSTEM_PROMPT,
        output_config: { effort: EFFORT, format: zodOutputFormat(assessmentSchema) },
        messages: [{ role: 'user', content: JSON.stringify(summary) }],
      });
      if (response.stop_reason !== 'end_turn' || !response.parsed_output) {
        log('Assessment not usable', { stopReason: response.stop_reason, stopDetails: response.stop_details ?? null });
        return respond(502, null, FAILED_MESSAGE);
      }
      return respond(200, trimLists(response.parsed_output));
    } catch (err) {
      log('Assessment request failed', { name: err?.name, status: err?.status, message: err?.message });
      return respond(502, null, FAILED_MESSAGE);
    }
  };
}
