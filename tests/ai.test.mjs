// AI output checks (SPEC 7.): nothing the model returns is stored without passing these.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkScores, checkDebrief, checkComments, checkReply, communityFactor, numbersIn, SCORE_KEYS, CREATIVE_SCHEMA, commentSlots } from '../functions/ai/schemas.js';
import { toAssignment, ASSIGNMENT_SCHEMA } from '../functions/ai/assignment.js';
import { SAMPLE_OUT } from '../functions/ai/sample-assignment.js';
import { fake } from '../functions/ai/fake.js';
import { audience } from '../engines/sim/index.js';

const scores = (v) => Object.fromEntries(SCORE_KEYS.map((k) => [k, { score: v, reason: 'Ok.' }]));

test('Q is the weighted average computed in code, scores are clamped', () => {
  assert.equal(checkScores({ scores: scores(10) }, { withReview: false }).q, 1);
  assert.equal(checkScores({ scores: scores(5) }, { withReview: false }).q, 0.5);
  assert.equal(checkScores({ scores: scores(14) }, { withReview: false }).detail.hook.score, 10);
  assert.throws(() => checkScores({ scores: { hook: { score: 5, reason: 'x' } } }, { withReview: false }));
});

test('a rejection must name a known rule', () => {
  const ok = checkScores({ review: { approved: false, policy_id: 'misleading-claims', reason: 'Garantált fogyás.' }, scores: scores(5) }, { withReview: true });
  assert.equal(ok.review.policyId, 'misleading-claims');
  assert.throws(() => checkScores({ review: { approved: false, policy_id: 'made-up', reason: 'x' }, scores: scores(5) }, { withReview: true }));
});

test('every object in the output schemas forbids extra fields (structured output requirement)', () => {
  const walk = (s) => { if (s?.type === 'object') { assert.equal(s.additionalProperties, false); Object.values(s.properties).forEach(walk); } if (s?.items) walk(s.items); if (s?.anyOf) s.anyOf.forEach(walk); };
  walk(CREATIVE_SCHEMA); walk(ASSIGNMENT_SCHEMA);
});

test('Hungarian numbers are recognised', () => {
  assert.deepEqual(numbersIn('22 260 Ft, 1,38% és 54 Ft'), [22260, 1.38, 54]);
});

test('the debrief may only quote numbers from its input', () => {
  const facts = 'spend 21 000 Ft, clicks 153, CTR 0,86%, cost per result 3 000 Ft';
  const good = { summary: 'Elköltöttél 21 000 Ft-ot, 153 kattintást kaptál.', strengths: [{ text: 'A CTR 0,86%.' }], improvements: [{ problem: 'Drága: 3 000 Ft.', step: 'Bővítsd a közönséget 3 nap alatt.' }], restart: 'Kezdj szélesebben.' };
  assert.equal(checkDebrief(good, facts).strengths.length, 1);
  const bad = { ...good, summary: 'Elköltöttél 25 000 Ft-ot.' };
  assert.throws(() => checkDebrief(bad, facts), (e) => e.bad?.includes(25000));
});

test('comments keep only valid targets; reply score mixes tone, help and speed', () => {
  const slots = commentSlots(3, [{}, {}], 'seed');
  const items = checkComments({ items: [{ slot: 0, text: 'Mikor nyittok?' }, { slot: 0, text: 'dupla' }, { slot: 7, text: 'rossz' }] }, slots);
  assert.equal(items.length, 1);
  assert.equal(items[0].author, slots[0].author);
  assert.equal(new Set(commentSlots(5, [{}], 'x').map((s) => s.author)).size, 5);
  assert.deepEqual(commentSlots(3, [{}], 'same'), commentSlots(3, [{}], 'same'));
  assert.equal(checkReply({ tone: 10, helpfulness: 10, feedback: 'Jó.' }, 0).score, 10);
  assert.ok(checkReply({ tone: 10, helpfulness: 10, feedback: 'Jó.' }, 3).score < 9);
});

test('community factor: good quick replies lift, ignored comments lower organic reach', () => {
  assert.equal(communityFactor([], 5), 1);
  assert.ok(communityFactor([{ simDay: 1, reply: { score: 9 } }], 3) > 1);
  assert.ok(communityFactor([{ simDay: 1 }, { simDay: 1 }, { simDay: 2 }], 5) < 1);
});

test('generated task becomes a valid market: shares sum to 1, home town fits best', () => {
  const a = toAssignment(SAMPLE_OUT, { budget: 50000, days: 14 });
  const sum = Object.values(a.market.regions).reduce((s, x) => s + x, 0);
  assert.ok(Math.abs(sum - 1) < 0.01);
  assert.equal(a.market.persona.regions['Révhalom'], 1);
  const home = audience(a.market, { regions: ['Révhalom'] });
  const all = audience(a.market, {});
  assert.ok(home.F > all.F && all.N > home.N);
  assert.throws(() => toAssignment({ ...SAMPLE_OUT, regions: [] }, {}));
});

test('the fake AI produces valid, checkable answers (emulator mode)', () => {
  const c = fake('creative', { text: 'Garantált fogyás egy hét alatt', headline: 'Most' });
  assert.equal(checkScores(c, { withReview: true }).review.approved, false);
  assert.equal(checkScores(fake('post', { text: 'Friss kifli reggel 7-től, gyertek!' }), { withReview: false }).detail.hook.score >= 5, true);
  const sl = commentSlots(3, [{}, {}], 'x');
  assert.equal(checkComments(fake('comments', { slots: sl }), sl).length, 3);
});
