import { AnthropicBedrock } from '@anthropic-ai/bedrock-sdk';

import { createHandler } from './handler.mjs';

const { AWS_REGION, MODEL_ID } = process.env;
if (!MODEL_ID) throw new Error('MODEL_ID environment variable is required');

// Uses the Lambda role's IAM credentials; no API key.
const client = new AnthropicBedrock({ awsRegion: AWS_REGION });

export const handler = createHandler({ client, modelId: MODEL_ID });
