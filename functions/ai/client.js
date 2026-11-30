// Claude calls (SPEC 7.): Anthropic SDK, structured JSON output, a model per task (MODELS). Opus and Sonnet
// get the server-side fallback on a refusal; Haiku has none, so a refusal there is a normal AiError and the
// caller's neutral fallback applies. In the emulator without a key (or with SMS_FAKE_AI=1) a deterministic
// fake answers (no cost, no network).
import Anthropic from '@anthropic-ai/sdk';
import { fake } from './fake.js';

/** The model of each AI task: Claude Haiku 5.5 everywhere (András, 2026-11-30; docs/ai-eval/README.md). */
export const MODELS = {
  creative: 'claude-haiku-5-5',
  post: 'claude-haiku-5-5',
  comments: 'claude-haiku-5-5',
  reply: 'claude-haiku-5-5',
  debrief: 'claude-haiku-5-5',
  assignment: 'claude-haiku-5-5',
};
const WITH_FALLBACK = new Set(['claude-opus-5-5', 'claude-sonnet-5-5']);

/** USD per million tokens (prompts up to 100K tokens), for the eval's cost estimate. */
export const PRICES = {
  'claude-opus-5-5': { in: 4, out: 20 },
  'claude-sonnet-5-5': { in: 2, out: 10 },
  'claude-haiku-5-5': { in: 0.1, out: 0.5 },
};

export class AiError extends Error {
  constructor(reason, message) { super(message ?? reason); this.reason = reason; }
}

let client = null;
let clientKey = null;
// Fake when explicitly asked (functions/.env.local: SMS_FAKE_AI=1, emulator only) or when there is no key in the emulator.
const useFake = (key) => process.env.FUNCTIONS_EMULATOR === 'true' && (!key || process.env.SMS_FAKE_AI === '1');

/**
 * Sends one request and returns the parsed JSON object (or { data, usage, model } with withUsage).
 * opts: { task, apiKey, system, content, schema, effort, maxTokens, fakeInput, model?, withUsage? }
 */
export async function callJson({ task, apiKey, system, content, schema, effort = 'low', maxTokens = 4000, fakeInput, model, withUsage = false }) {
  if (useFake(apiKey)) { const data = fake(task, fakeInput ?? {}); return withUsage ? { data, usage: null, model: 'fake' } : data; }
  if (!apiKey) throw new AiError('no-key', 'ANTHROPIC_API_KEY is not set');
  if (!client || clientKey !== apiKey) { client = new Anthropic({ apiKey, maxRetries: 2, timeout: 120_000 }); clientKey = apiKey; }
  const m = model ?? MODELS[task] ?? MODELS.creative;
  const params = {
    model: m, max_tokens: maxTokens, system,
    messages: [{ role: 'user', content }],
    output_config: { effort, format: { type: 'json_schema', schema } },
  };
  let res;
  try {
    res = WITH_FALLBACK.has(m)
      ? await client.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
      : await client.messages.create(params);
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
  let data;
  try { data = JSON.parse(text); } catch { throw new AiError('bad-json', text.slice(0, 200)); }
  return withUsage ? { data, usage: res.usage, model: res.model } : data;
}
