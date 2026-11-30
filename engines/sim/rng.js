// Seeded randomness (SPEC 6.5 „Zaj”): the seed is a string such as `workspace|adset|day|metric`, so the same
// settings always give the same numbers, and two students get independent noise.

/** 32-bit FNV-1a hash of a string. */
export function hashString(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32 generator: returns a function giving floats in [0, 1). */
export function generator(seed) {
  let a = typeof seed === 'string' ? hashString(seed) : seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard normal from a seed (Box–Muller). */
export function normal(seed) {
  const r = generator(seed);
  const u = Math.max(r(), 1e-12);
  const v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Log-normal multiplier with mean 1: exp(σZ − σ²/2). */
export function lognormal(seed, sigma) {
  return Math.exp(sigma * normal(seed) - (sigma * sigma) / 2);
}

/** Rounds x to an integer at random in proportion to its fraction (1.3 -> 1 seven times out of ten, else 2). */
export function roundStochastic(x, seed) {
  const f = Math.floor(x);
  return f + (generator(seed)() < x - f ? 1 : 0);
}
