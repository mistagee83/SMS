// Pure helpers for student accounts (SPEC 8.1, 11.): username normalisation, password hashing (scrypt) and
// the login rate limit. No Firebase here, so the tests and the seed scripts use the same code.
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/** Usernames are lowercase ASCII: letters, digits, '-', '_' and '.', 3–40 characters. */
export function normalizeUsername(raw) {
  const u = String(raw ?? '').trim().toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, ''); // á -> a, ő -> o
  return /^[a-z0-9][a-z0-9._-]{2,39}$/.test(u) ? u : null;
}

const N = 16384, R = 8, P = 1, LEN = 32;

/** Returns { salt, hash } as base64 strings. */
export function hashPassword(password, salt = randomBytes(16)) {
  const s = Buffer.isBuffer(salt) ? salt : Buffer.from(salt, 'base64');
  const hash = scryptSync(String(password), s, LEN, { N, r: R, p: P });
  return { salt: s.toString('base64'), hash: hash.toString('base64') };
}

export function verifyPassword(password, { salt, hash } = {}) {
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const actual = scryptSync(String(password), Buffer.from(salt, 'base64'), expected.length, { N, r: R, p: P });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Readable generated passwords for the printed class list: no 0/O, 1/l/I. Example: "kefe-7m4q-tapa". */
const WORDS = ['alma', 'bors', 'csiga', 'dinnye', 'eper', 'fecske', 'gomba', 'hajo', 'kefe', 'labda', 'mak', 'nyuszi',
  'paprika', 'repa', 'szilva', 'tapa', 'uborka', 'vonat', 'zokni', 'cica', 'felho', 'kocka', 'mozi', 'roller'];
const CHARS = '23456789abcdefghjkmnpqrstuvwxyz';
export function generatePassword(rand = randomBytes) {
  const b = rand(8);
  const word = (i) => WORDS[b[i] % WORDS.length];
  const mid = [2, 3, 4, 5].map((i) => CHARS[b[i] % CHARS.length]).join('');
  return `${word(0)}-${mid}-${word(1)}`;
}

/** Login rate limit (SPEC 11.): at most MAX failures in WINDOW_MS per username. */
export const MAX_FAILURES = 5;
export const WINDOW_MS = 10 * 60 * 1000;

/** Failure timestamps still inside the window. */
export function recentFailures(failures = [], now = Date.now()) {
  return failures.filter((t) => typeof t === 'number' && now - t < WINDOW_MS);
}

export function isLocked(failures, now = Date.now()) {
  return recentFailures(failures, now).length >= MAX_FAILURES;
}
