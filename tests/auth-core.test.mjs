import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeUsername, hashPassword, verifyPassword, generatePassword,
  isLocked, recentFailures, MAX_FAILURES, WINDOW_MS,
} from '../functions/lib/auth-core.js';

test('usernames are trimmed, lowercased and stripped of accents', () => {
  assert.equal(normalizeUsername('  11B-Kata '), '11b-kata');
  assert.equal(normalizeUsername('Ödön.Ürge'), 'odon.urge');
});

test('invalid usernames are refused', () => {
  for (const bad of ['', 'ab', 'kata kovacs', '-kata', 'kata!', 'a'.repeat(41), null, undefined]) {
    assert.equal(normalizeUsername(bad), null, String(bad));
  }
});

test('a hashed password verifies, a wrong one does not', () => {
  const h = hashPassword('kefe-7m4q-tapa');
  assert.ok(verifyPassword('kefe-7m4q-tapa', h));
  assert.ok(!verifyPassword('kefe-7m4q-tapX', h));
  assert.ok(!verifyPassword('anything', {}));
  assert.notEqual(hashPassword('same').salt, hashPassword('same').salt);
});

test('generated passwords are readable: word-4 chars-word, no ambiguous characters', () => {
  for (let i = 0; i < 200; i++) {
    const p = generatePassword();
    assert.match(p, /^[a-z]+-[2-9a-hjkmnp-z]{4}-[a-z]+$/);
  }
});

test('five failures inside ten minutes lock the username; old failures expire', () => {
  const now = 1_000_000_000;
  const four = Array.from({ length: MAX_FAILURES - 1 }, (_, i) => now - i * 1000);
  assert.equal(isLocked(four, now), false);
  assert.equal(isLocked([...four, now], now), true);
  const old = Array.from({ length: MAX_FAILURES }, () => now - WINDOW_MS - 1);
  assert.equal(isLocked(old, now), false);
  assert.deepEqual(recentFailures([now - WINDOW_MS - 1, now - 5, 'x'], now), [now - 5]);
});

import { buildTree, stepsToRun } from '../functions/lib/tree.js';

test('buildTree keeps only published items and nests them', () => {
  const tree = buildTree(
    [{ id: 'c1', name: 'K', objective: 'sales', status: 'published' }, { id: 'c2', status: 'draft' }],
    [{ id: 's1', campaignId: 'c1', status: 'published', targeting: {} }, { id: 's2', campaignId: 'c1', status: 'draft' }],
    [{ id: 'a1', adsetId: 's1', status: 'published', format: 'image_square' }, { id: 'a2', adsetId: 's1', status: 'draft' }],
  );
  assert.equal(tree.length, 1);
  assert.deepEqual(tree[0].adsets.map((s) => s.id), ['s1']);
  assert.deepEqual(tree[0].adsets[0].ads.map((a) => a.id), ['a1']);
  assert.equal(tree[0].adsets[0].ads[0].q, 0.5);
});

test('stepsToRun never runs past the last day', () => {
  assert.equal(stepsToRun(1, 0, 14), 1);
  assert.equal(stepsToRun(7, 10, 14), 4);
  assert.equal(stepsToRun('end', 3, 14), 11);
  assert.equal(stepsToRun(1, 14, 14), 0);
});

import { postsForDay } from '../functions/lib/tree.js';

test('postsForDay picks the day\'s scheduled posts and maps their type', () => {
  const posts = [
    { id: 'a', status: 'scheduled', day: 3, surface: 'ig', kind: 'reels', hour: 19 },
    { id: 'b', status: 'scheduled', day: 3, surface: 'fb', kind: 'post', type: 'carousel' },
    { id: 'c', status: 'draft', day: 3, surface: 'fb', kind: 'post' },
    { id: 'd', status: 'scheduled', day: 4, surface: 'fb', kind: 'story' },
  ];
  assert.deepEqual(postsForDay(posts, 3).map((p) => [p.id, p.surface, p.type, p.hour]), [['a', 'ig', 'reels', 19], ['b', 'fb', 'carousel', 12]]);
});
