import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MISSIONS, missionOf, missionIdOf, progress, missionAssignment, seedItems, SEED, TEACHER_STEPS } from '../engines/tutorial/index.js';
import { MORZSA } from '../engines/tutorial/market.js';
import { simulateDays } from '../engines/sim/index.js';
import { buildTree } from '../functions/lib/tree.js';

// glossary.js imports /engines (browser path), so read its term ids as text.
const TERMS = new Set([...readFileSync(new URL('../public/js/glossary.js', import.meta.url), 'utf8').matchAll(/id: '([a-z-]+)'/g)].map((x) => x[1]));
const term = (id) => TERMS.has(id);
const sample = JSON.parse(readFileSync(new URL('../samples/tasks/morzsa-pekseg.json', import.meta.url), 'utf8'));

test('the missions use the Morzsa sample market', () => {
  const { id, budget, days, ...rest } = sample;
  assert.deepEqual(MORZSA, rest);
});

test('missions are well formed: unique keys, glossary terms exist, task documents are valid', () => {
  assert.deepEqual(MISSIONS.map((m) => m.n), [1, 2, 3]);
  for (const m of MISSIONS) {
    const keys = m.steps.map((s) => s.key);
    assert.equal(new Set(keys).size, keys.length, `duplicate step key in mission ${m.n}`);
    for (const s of m.steps) assert.ok(s.title && s.why && s.route && s.target && typeof s.check === 'function', `${m.n}/${s.key}`);
    for (const [, id] of m.learned) assert.ok(term(id), `glossary term ${id}`);
    const a = missionAssignment(m, 'cls1');
    assert.equal(a.tutorial, m.n);
    assert.equal(a.market.days, m.days);
    assert.equal(a.budget, m.budget);
    assert.equal(missionIdOf(`${m.id}-cls1`), m.n);
  }
  assert.equal(missionIdOf('abc123'), null);
  assert.equal(missionOf('2').n, 2);
});

test('a fresh mission workspace has nothing done; the next step is the first', () => {
  for (const m of MISSIONS) {
    const p = progress(m, { ws: { simDay: 0, status: 'active', tutorial: { mission: m.n, seen: [] } }, assignment: missionAssignment(m, 'c'), ...(seedItems(m) ?? {}) });
    assert.equal(p.done, 0, `mission ${m.n}`);
    assert.equal(p.next.key, m.steps[0].key);
    assert.equal(p.complete, false);
  }
});

test('mission 1 completes from posts, days, a visit and a reply', () => {
  const m = missionOf(1);
  const assignment = missionAssignment(m, 'c');
  const p = progress(m, {
    ws: { simDay: 3, status: 'active', page: { bio: 'Kézműves pékség Kalászdon.', profile: { url: 'x' } }, tutorial: { mission: 1, seen: ['route:statisztikak'] } },
    assignment,
    posts: [
      { status: 'published', media: [{ url: 'a' }], hour: 9 },
      { status: 'scheduled', media: [], hour: 18 },
      { status: 'scheduled', media: [], hour: 3 },
    ],
    inbox: [{ reply: { text: 'Köszönjük!' } }],
  });
  assert.equal(p.complete, true, p.steps.filter((s) => !s.done).map((s) => s.key).join());
  // Two posts at bad hours are not enough for the scheduling step.
  const q = progress(m, { ws: { simDay: 0 }, assignment, posts: [{ status: 'scheduled', hour: 3 }, { status: 'scheduled', hour: 2 }, { status: 'draft', hour: 18 }] });
  assert.equal(q.steps.find((s) => s.key === 'schedule').done, false);
});

test('mission 3: the seeded campaign has no step done; fixing it completes the steps', () => {
  const m = missionOf(3);
  const seed = seedItems(m);
  const base = { ws: { simDay: 3, status: 'active', tutorial: { mission: 3, seen: [] } }, assignment: missionAssignment(m, 'c'), ...seed };
  assert.equal(progress(m, base).done, 0);
  const fixed = progress(m, {
    ...base,
    ws: { simDay: 10, status: 'submitted', tutorial: { mission: 3, seen: ['breakdown'] } },
    campaigns: [{ ...seed.campaigns[0], objective: 'sales' }, { id: 'ab', status: 'published', objective: 'sales', abTest: true }],
    adsets: [{ ...seed.adsets[0], targeting: { ...seed.adsets[0].targeting, regions: ['Kalászd'] } }],
    ads: [{ ...seed.ads[0], on: false }, { id: 'new', status: 'published', on: true }],
    debriefs: [{ id: SEED.campaign }],
  });
  assert.equal(fixed.complete, true, fixed.steps.filter((s) => !s.done).map((s) => s.key).join());
});

test('mission 3 story: the seeded campaign sells less than the fixed one for the same money', () => {
  const m = missionOf(3);
  const seed = seedItems(m);
  const market = missionAssignment(m, 'c').market;
  const bad = buildTree(seed.campaigns, seed.adsets, seed.ads);
  const good = buildTree(
    [{ ...seed.campaigns[0], objective: 'sales' }],
    [{ ...seed.adsets[0], optimization: 'purchases', targeting: { ...seed.adsets[0].targeting, regions: ['Kalászd'], interests: ['Kenyér és pékáru', 'Reggeli és brunch', 'Helyi termékek'] } }],
    [{ ...seed.ads[0], q: 0.7 }],
  );
  const sum = (runs, k) => runs.reduce((s, r) => s + r.totals[k], 0);
  const b = simulateDays({ market, workspaceId: 'ws', campaigns: bad, days: 10, budget: m.budget });
  const g = simulateDays({ market, workspaceId: 'ws', campaigns: good, days: 10, budget: m.budget });
  assert.ok(sum(g, 'purchases') > sum(b, 'purchases') * 2, `good ${sum(g, 'purchases')} vs bad ${sum(b, 'purchases')}`);
  assert.ok(sum(b.slice(0, 3), 'spend') > 0, 'the bad campaign spends in its first three days');
});

test('teacher intro steps read the teacher data', () => {
  const empty = { classes: [], students: [], assignments: [], workspaces: [], seen: [] };
  assert.equal(TEACHER_STEPS.filter((s) => s.check(empty)).length, 0);
  const full = { classes: [{}], students: [{}], assignments: [{}], workspaces: [{ simDay: 2, grade: { percent: 80 } }], seen: ['slips'] };
  assert.equal(TEACHER_STEPS.filter((s) => s.check(full)).length, TEACHER_STEPS.length);
});
