// Claude calls (SPEC 7.): Anthropic SDK, model claude-opus-5-5, structured JSON output, server-side fallback
// on a refusal. In the emulator without a key, a deterministic fake answers (no cost, no network).
import Anthropic from '@anthropic-ai/sdk';
import { fake } from './fake.js';

export const MODEL = 'claude-opus-5-5';

export class AiError extends Error {
  constructor(reason, message) { super(message ?? reason); this.reason = reason; }
}

let client = null;
// Fake when explicitly asked (functions/.env.local: SMS_FAKE_AI=1, emulator only) or when there is no key in the emulator.
const useFake = (key) => process.env.FUNCTIONS_EMULATOR === 'true' && (!key || process.env.SMS_FAKE_AI === '1');

/**
 * Sends one request and returns the parsed JSON object.
 * opts: { task (fake-mode name), apiKey, system, content (string | content blocks), schema, effort, maxTokens, fakeInput }
 */
export async function callJson({ task, apiKey, system, content, schema, effort = 'low', maxTokens = 4000, fakeInput }) {
  if (useFake(apiKey)) return fake(task, fakeInput ?? {});
  if (!apiKey) throw new AiError('no-key', 'ANTHROPIC_API_KEY is not set');
  client ??= new Anthropic({ apiKey, maxRetries: 2, timeout: 90_000 });
  let res;
  try {
    res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: maxTokens,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system,
      messages: [{ role: 'user', content }],
      output_config: { effort, format: { type: 'json_schema', schema } },
    });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw new AiError('rate-limited', e.message);
    if (e instanceof Anthropic.AuthenticationError) throw new AiError('no-key', e.message);
    if (e instanceof Anthropic.BadRequestError) throw new AiError('bad-request', e.message);
    if (e instanceof Anthropic.APIConnectionError || e instanceof Anthropic.APIError) throw new AiError('unavailable', e.message);
    throw e;
  }
  if (res.stop_reason === 'refusal') throw new AiError('refused', res.stop_details?.explanation ?? 'refused');
  if (res.stop_reason === 'max_tokens') throw new AiError('truncated');
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  try { return JSON.parse(text); } catch { throw new AiError('bad-json', text.slice(0, 200)); }
}
