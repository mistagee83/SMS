import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classCode, nickOf, makeUsernames, parseNames, checkRequirements, summarize } from '../functions/lib/teacher-core.js';
import { normalizeUsername } from '../functions/lib/auth-core.js';

test('class codes and nicknames are short ASCII', () => {
  assert.equal(classCode('11.B'), '11b');
  assert.equal(classCode('Kereskedő 10/A'), 'kereskedo1');
  assert.equal(nickOf('Kovács Éva'), 'eva');
  assert.equal(nickOf('Ödön'), 'odon');
});

test('usernames are unique within the class and valid for sign-in', () => {
  const names = ['Kovács Anna', 'Nagy Anna', 'Szabó Béla', 'Tóth Anna'];
  const u = makeUsernames('11b', names, new Set(['11b-bela']));
  assert.deepEqual(u, ['11b-anna', '11b-anna2', '11b-bela2', '11b-anna3']);
  for (const x of u) assert.equal(normalizeUsername(x), x);
});

test('a pasted class list is cleaned', () => {
  assert.deepEqual(parseNames('1. Kovács  Anna\n\n2) Nagy Béla\r\n   Szabó Cili  '), ['Kovács Anna', 'Nagy Béla', 'Szabó Cili']);
});

test('summary and requirements', () => {
  const s = summarize({
    goal: 'leads',
    days: [{ totals: { spend: 3000, leads: 2, clicks: 40, impressions: 3000, revenue: 0 } }, { totals: { spend: 3000, leads: 4, clicks: 30, impressions: 2800 } }],
    campaigns: [{ status: 'published', abTest: true }, { status: 'draft' }],
    adsets: [{ status: 'published' }, { status: 'published' }],
    ads: [{ status: 'published', q: 0.6 }, { status: 'rejected', q: 0.2 }],
    posts: [{ status: 'published' }, { status: 'scheduled' }],
    inbox: [{ reply: { text: 'x' } }, {}],
    debriefs: [],
  });
  assert.equal(s.result, 6);
  assert.equal(s.cpr, 1000);
  assert.equal(s.adsets, 2);
  assert.equal(s.abTests, 1);
  assert.equal(s.avgQ, 0.6);
  const r = checkRequirements([{ type: 'minAdsets', n: 2 }, { type: 'minPosts', n: 3 }, { type: 'abTest' }, { type: 'debrief' }], s);
  assert.deepEqual(r.map((x) => x.met), [true, false, true, false]);
  assert.equal(r[1].label, 'Legalább 3 megjelent poszt');
});
