// JSON schemas for the model's structured output (SPEC 7.) and the checks every output passes before it is
// stored. Pure: tests import this file. Range checks live here because the API does not enforce minimum/maximum.
import { POLICY_IDS } from './policies.js';

const str = { type: 'string' };
const int = { type: 'integer' };
const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const arr = (items) => ({ type: 'array', items });

export const SCORE_KEYS = ['hook', 'clarity', 'offer', 'cta_fit', 'audience_fit', 'format_fit'];
/** Weights of Q (SPEC 7.1); the weighted average is computed here, never by the model. */
export const SCORE_WEIGHTS = { hook: 0.2, clarity: 0.15, offer: 0.2, cta_fit: 0.15, audience_fit: 0.2, format_fit: 0.1 };
export const SCORE_LABELS = {
  hook: 'Figyelemfelkeltés', clarity: 'Érthetőség', offer: 'Ajánlat és előny',
  cta_fit: 'Gomb és cél illeszkedése', audience_fit: 'Közönséghez illeszkedés', format_fit: 'Formátum és elhelyezés',
};

const scoreItem = obj({ score: int, reason: str });
export const CREATIVE_SCHEMA = obj({
  review: obj({ approved: { type: 'boolean' }, policy_id: { anyOf: [{ type: 'string', enum: POLICY_IDS }, { type: 'null' }] }, reason: str }),
  scores: obj(Object.fromEntries(SCORE_KEYS.map((k) => [k, scoreItem]))),
});
export const POST_SCHEMA = obj({ scores: obj(Object.fromEntries(SCORE_KEYS.map((k) => [k, scoreItem]))) });

export const DEBRIEF_SCHEMA = obj({
  summary: str,
  strengths: arr(obj({ text: str })),
  improvements: arr(obj({ problem: str, step: str })),
  restart: str,
});

export const COMMENTS_SCHEMA = obj({ items: arr(obj({ slot: int, text: str })) });

export const REPLY_SCHEMA = obj({ tone: int, helpfulness: int, feedback: str });

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/** Checks and normalises a creative / post result. Returns { q, detail, review? } or throws. */
export function checkScores(out, { withReview }) {
  if (!out || typeof out !== 'object' || !out.scores) throw new Error('shape');
  const detail = {};
  let q = 0;
  for (const k of SCORE_KEYS) {
    const s = out.scores[k];
    if (!s || !Number.isFinite(s.score) || typeof s.reason !== 'string' || !s.reason.trim()) throw new Error(`score:${k}`);
    const v = clamp(Math.round(s.score), 0, 10);
    detail[k] = { score: v, reason: s.reason.trim().slice(0, 300) };
    q += (v / 10) * SCORE_WEIGHTS[k];
  }
  const res = { q: Math.round(q * 1000) / 1000, detail };
  if (withReview) {
    const r = out.review;
    if (!r || typeof r.approved !== 'boolean' || typeof r.reason !== 'string') throw new Error('review');
    if (!r.approved && !POLICY_IDS.includes(r.policy_id)) throw new Error('policy');
    res.review = { approved: r.approved, policyId: r.approved ? null : r.policy_id, reason: r.reason.trim().slice(0, 400) };
  }
  return res;
}

/** Numbers written in Hungarian text ("1 234", "3,5", "54 Ft", "12%"). */
export function numbersIn(text) {
  return (String(text).match(/\d{1,3}(?:[  ]\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g) ?? [])
    .map((s) => Number(s.replace(/[  ]/g, '').replace(',', '.')));
}

/**
 * Debrief check (SPEC 7.2): the model may quote only numbers that appear in its input (rounded variants
 * allowed), plus small counting numbers (1–10, e.g. "3 nap").
 */
export function checkDebrief(out, inputText) {
  if (!out || typeof out.summary !== 'string' || !Array.isArray(out.strengths) || !Array.isArray(out.improvements) || typeof out.restart !== 'string') throw new Error('shape');
  if (out.strengths.length < 1 || out.improvements.length < 1) throw new Error('empty');
  const allowed = numbersIn(inputText);
  const ok = (n) => n <= 10 || allowed.some((a) => a === n || Math.round(a) === n || Math.round(a * 10) / 10 === n || Math.round(a * 100) / 100 === n
    || (a < 1 && Math.round(a * 1000) / 10 === n) || (a < 1 && Math.round(a * 100) === n));
  const texts = [out.summary, out.restart, ...out.strengths.map((s) => s.text), ...out.improvements.flatMap((s) => [s.problem, s.step])];
  const bad = texts.flatMap(numbersIn).filter((n) => !ok(n));
  if (bad.length) throw Object.assign(new Error('numbers'), { bad });
  return {
    summary: out.summary.trim(),
    strengths: out.strengths.slice(0, 3).map((s) => ({ text: s.text.trim() })),
    improvements: out.improvements.slice(0, 3).map((s) => ({ problem: s.problem.trim(), step: s.step.trim() })),
    restart: out.restart.trim(),
  };
}

/** Joins the model's texts to the slots the code chose (author, intent, kind, target); one text per slot. */
export function checkComments(out, slots) {
  if (!out || !Array.isArray(out.items)) throw new Error('shape');
  const seen = new Set();
  return out.items
    .filter((i) => Number.isInteger(i.slot) && i.slot >= 0 && i.slot < slots.length && typeof i.text === 'string' && i.text.trim() && !seen.has(i.slot) && seen.add(i.slot))
    .map((i) => ({ ...slots[i.slot], text: i.text.trim().slice(0, 400) }));
}

const FIRST = ['Anna', 'Bence', 'Csilla', 'Dániel', 'Edit', 'Ferenc', 'Gréta', 'Hajnalka', 'Ildikó', 'János', 'Kinga', 'László', 'Márta', 'Norbert', 'Orsolya', 'Péter',
  'Rita', 'Sándor', 'Tímea', 'Zoltán', 'Ágnes', 'Balázs', 'Dóra', 'Erik', 'Fanni', 'Gergő', 'Judit', 'Krisztián', 'Luca', 'Máté', 'Nóra', 'Olivér', 'Petra', 'Richárd', 'Szilvia', 'Tamás', 'Vivien', 'Zsolt', 'Boglárka', 'Levente'];
const INITIAL = 'ABCDEFGHKLMNOPRSTVZ';
const INTENTS = [['question', 0.32], ['praise', 0.24], ['purchase_intent', 0.18], ['complaint', 0.18], ['troll', 0.08]];

/** Chooses who writes what about which target (deterministic from the seed); the model only writes the text. */
export function commentSlots(count, targets, seed, used = new Set()) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const rnd = () => { h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5) >>> 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; };
  const out = [];
  for (let i = 0; i < count; i++) {
    let author;
    for (let tries = 0; tries < 20; tries++) { author = `${FIRST[Math.floor(rnd() * FIRST.length)]} ${INITIAL[Math.floor(rnd() * INITIAL.length)]}.`; if (!used.has(author)) break; }
    used.add(author);
    let u = rnd(), intent = INTENTS[0][0];
    for (const [k, w] of INTENTS) { if (u < w) { intent = k; break; } u -= w; }
    const target = Math.min(targets.length - 1, Math.floor(rnd() * targets.length));
    out.push({ target, kind: intent === 'question' && rnd() < 0.4 ? 'message' : 'comment', intent, author });
  }
  return out;
}

/** Reply score: tone and helpfulness from the model, speed from the simulated days (SPEC 7.4). */
export function checkReply(out, daysLate) {
  if (!out || !Number.isFinite(out.tone) || !Number.isFinite(out.helpfulness) || typeof out.feedback !== 'string') throw new Error('shape');
  const tone = clamp(Math.round(out.tone), 0, 10), helpfulness = clamp(Math.round(out.helpfulness), 0, 10);
  const speed = daysLate <= 0 ? 10 : daysLate === 1 ? 7 : daysLate === 2 ? 4 : 1;
  return { tone, helpfulness, speed, score: Math.round((tone * 0.35 + helpfulness * 0.45 + speed * 0.2) * 10) / 10, feedback: out.feedback.trim().slice(0, 400) };
}

/**
 * Community factor for organic reach (SPEC 7.4): good, quick answers lift reach a little, ignored comments
 * lower it. inbox: [{ simDay, reply?: { score, simDay } }], day: today's index.
 */
export function communityFactor(inbox, day) {
  const due = inbox.filter((m) => m.simDay < day);
  if (!due.length) return 1;
  const ignored = due.filter((m) => !m.reply && day - m.simDay >= 2).length;
  const scored = due.filter((m) => m.reply?.score != null);
  const avg = scored.length ? scored.reduce((s, m) => s + m.reply.score, 0) / scored.length : null;
  let f = 1;
  if (avg != null) f += (avg - 5) * 0.01;      // ±5% at most
  f -= Math.min(0.1, ignored * 0.02);          // up to −10% for ignored comments
  return Math.round(clamp(f, 0.85, 1.05) * 1000) / 1000;
}
