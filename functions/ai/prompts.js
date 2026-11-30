// Versioned prompts (SPEC 7.). The version is stored with every result, so an old score can be told apart
// from a new one. Instructions in English for precision; every text the student reads is Hungarian.
import { POLICIES } from './policies.js';
import { SCORE_KEYS, SCORE_LABELS } from './schemas.js';

export const PROMPT_VERSION = 'v4-2026-11-30';

const OBJ = { awareness: 'Ismertség', traffic: 'Forgalom', engagement: 'Interakció', leads: 'Potenciális ügyfelek', app: 'Alkalmazás-promóció', sales: 'Értékesítés' };
const HU_RULES = 'Write every text field in Hungarian, in plain, friendly sentences a 16-year-old vocational student understands. No emojis, no exclamation marks. Address the student informally (te).';

/** A short, readable summary of the task's persona for the prompts. */
export function personaSummary(market = {}) {
  const cells = Object.entries(market.persona?.cells ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 4)
    .map(([k, w]) => `${k.replace('|f', ' nők').replace('|m', ' férfiak')} (${Math.round(w * 100)}%)`);
  const interests = Object.entries(market.persona?.interests ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k]) => k);
  const home = Object.entries(market.persona?.regions ?? {}).sort((a, b) => b[1] - a[1])[0]?.[0];
  return `Ideal customers: ${cells.join(', ')}. Interests: ${interests.join(', ')}.${home ? ` They live mainly in ${home}.` : ''} Average order value: ${market.product?.price ?? '?'} Ft (not the price of a single item).`;
}

export function creativeRequest({ market, brief, company, objective, ad, placements, withReview, image }) {
  const system = [
    'You evaluate social media ads written by vocational students in an educational ad simulator (not a real platform).',
    'Score the creative 0–10 on each criterion against the task and its audience, strictly but fairly: 5 = average, 8+ = genuinely good, 3- = clearly weak.',
    `Criteria: ${SCORE_KEYS.map((k) => `${k} (${SCORE_LABELS[k]})`).join('; ')}.`,
    'Each reason is one Hungarian sentence that says what to keep or change, concretely.',
    withReview ? `Also review the ad against these rules and reject only a clear violation:\n${POLICIES.map((p) => `- ${p.id} („${p.title}”): ${p.text}`).join('\n')}\nIf approved, policy_id is null and reason is one short Hungarian sentence. If rejected, put the rule id in policy_id; in reason refer to rules only by their Hungarian title in quotes, never by id, and quote the problem.` : 'review is not needed: set approved true, policy_id null, reason "".',
    HU_RULES,
  ].join('\n');
  const text = [
    `Company: ${company}. Task brief: ${brief}`,
    personaSummary(market),
    `Campaign objective: ${OBJ[objective] ?? objective}. Placements: ${placements}.`,
    `Format: ${ad.format}${ad.video ? ` (video placeholder, ${ad.video.length ?? '?'} s: ${ad.video.note ?? ''})` : ''}.`,
    `Primary text: """${ad.primaryText ?? ''}"""`,
    `Headline: """${ad.headline ?? ''}"""`,
    `Description: """${ad.description ?? ''}"""`,
    `Button: ${ad.cta ?? ''}. Link: ${ad.url ?? ''}.`,
    image ? 'The image is attached.' : 'There is no image.',
  ].join('\n');
  const content = image ? [image, { type: 'text', text }] : text;
  return { system, content };
}

export function postRequest({ market, brief, company, post, image }) {
  const system = [
    'You evaluate organic social media posts (not ads) written by vocational students in an educational simulator.',
    'Score 0–10 on each criterion against the brand and its audience: 5 = average, 8+ = genuinely good.',
    `Criteria: ${SCORE_KEYS.map((k) => `${k} (${SCORE_LABELS[k]})`).join('; ')}. For posts, cta_fit means whether the post invites a reaction or next step; offer means the value for the follower (useful, entertaining or a deal).`,
    'Each reason is one Hungarian sentence.', HU_RULES,
  ].join('\n');
  const text = [
    `Brand: ${company}. Context: ${brief}`, personaSummary(market),
    `Surface: ${post.surface === 'ig' ? 'Instagram' : 'Facebook'} ${post.kind}${post.kind === 'post' ? ` (${post.type})` : ''}. Time: ${post.time}.`,
    post.video ? `Reels placeholder: ${post.video.length ?? '?'} s, ${post.video.note ?? ''}` : '',
    `Text: """${post.text ?? ''}"""`, post.hashtags ? `Hashtags: ${post.hashtags}` : '',
    image ? 'The image is attached.' : 'There is no image.',
  ].filter(Boolean).join('\n');
  return { system, content: image ? [image, { type: 'text', text }] : text };
}

export function debriefRequest({ facts }) {
  const system = [
    'You are a friendly marketing teacher writing feedback on a student\'s simulated ad campaign.',
    'Use ONLY the facts and numbers given. Never invent numbers; if you mention a number, copy it from the facts.',
    'Write: a 2–3 sentence summary; exactly 3 strengths; exactly 3 improvements, each with the problem and one concrete next step; one sentence on what to do differently when starting again.',
    'Explain causes with the simulator\'s factors (audience size, fit, creative quality, learning phase, frequency, objective).', HU_RULES,
  ].join('\n');
  return { system, content: facts };
}

const INTENT_EN = {
  question: 'asks a concrete practical question (opening hours, price, ingredients, delivery, allergens, parking)',
  praise: 'praises something specific they experienced',
  purchase_intent: 'wants to buy or order and asks how',
  complaint: 'complains politely but clearly about a concrete bad experience (sold out, waiting, price, quality)',
  troll: 'is mildly snarky or off-topic, not offensive',
};
export function commentsRequest({ company, brief, market, targets, slots, earlier = [] }) {
  const system = [
    'You write realistic, fictional comments and private messages from customers of a small business, for an educational social media simulator.',
    'For every slot write exactly one text in the voice of that person with that intent, about that target. Vary length, style and vocabulary between slots; people write differently (some short and informal, some polite and in full sentences, an occasional typo is fine).',
    'Never repeat or closely paraphrase the earlier comments listed. Nothing offensive, nothing about real people, no links. Emojis sparingly and not in every text.',
    'Language: natural Hungarian social media style, 1–2 sentences.',
  ].join('\n');
  const content = [
    `Business: ${company}. ${brief}`, personaSummary(market),
    'Targets (index: content):', ...targets.map((t, i) => `${i}: ${t.kind === 'ad' ? 'Ad' : 'Post'} – ${t.text.slice(0, 300)}`),
    'Slots:', ...slots.map((s, i) => `${i}: ${s.author}, ${s.kind === 'message' ? 'private message' : 'public comment'} on target ${s.target}, ${INTENT_EN[s.intent]}`),
    earlier.length ? `Earlier comments (do not repeat): ${earlier.map((e) => `"${e}"`).join(' | ')}` : '',
  ].filter(Boolean).join('\n');
  return { system, content };
}

export function replyRequest({ company, comment, reply }) {
  const system = [
    'You assess a student\'s reply to a customer comment on a business page, in an educational simulator.',
    'Score tone 0–10 (polite, warm, on-brand, no defensiveness) and helpfulness 0–10 (answers the question, solves the problem, gives a next step).',
    'feedback is one or two Hungarian sentences: what was good and one concrete improvement.', HU_RULES,
  ].join('\n');
  return { system, content: `Business: ${company}.\nCustomer (${comment.author}) wrote: """${comment.text}"""\nStudent replied: """${reply}"""` };
}

export function assignmentRequest({ input }) {
  const system = [
    'You design a realistic practice task for a Hungarian vocational marketing class, set in a fictional country with fictional towns.',
    'Invent a small local business, a short brief (3–4 sentences, what they sell, the goal, the budget and time frame), and the market parameters as asked.',
    'Town names must be invented Hungarian-sounding names, never real towns, and new ones each time (do not use Kalászd, Révhalom, Dunavár, Napkút or Tölgyesd). The business name must be invented.',
    'A local business (shop, salon, restaurant, gym, service) sits in a small or mid-size town: home_region share_percent 3–8, plus one big city of 25–40% and 2–4 other towns. An online or national business (webshop, app, nationwide service) has no strong home: give every town a persona_weight of 6–10.',
    'Give 4–6 towns (home_region is one of them, the business is there), and 10–14 interests: about 6 that fit the business and 4–6 unrelated ones (e.g. football, video games), so students can make targeting mistakes. Give persona_cells for all 12 age × gender groups.',
    'Shares are percentages of the national adult population (an interest typically 3–20%). persona weights: 0–10, how well a group fits the ideal customer. active_hours: 4–8 hours of the day when the audience is online. weekday_conversion_percent: 7 values, Monday first, around 100.',
    HU_RULES,
  ].join('\n');
  return { system, content: `Teacher's request: ${JSON.stringify(input)}` };
}
