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
