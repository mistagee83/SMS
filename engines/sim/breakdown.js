// Breakdowns for the report's „Lebontás” (SPEC 4.1): a day's ad set totals split by placement, age and gender.
// The split never changes the totals: integers are apportioned with the largest-remainder method.
import { AGE_BANDS, GENDERS } from './defaults.js';
import { matchingCells } from './audience.js';
import { generator } from './rng.js';

/** Splits an integer total by weights so the parts are integers summing exactly to the total. */
export function apportion(total, weights) {
  const keys = Object.keys(weights);
  const sumW = keys.reduce((s, k) => s + Math.max(0, weights[k]), 0);
  if (!keys.length) return {};
  if (sumW <= 0 || total <= 0) return Object.fromEntries(keys.map((k) => [k, 0]));
  const raw = keys.map((k) => (total * Math.max(0, weights[k])) / sumW);
  const out = raw.map(Math.floor);
  let left = Math.round(total) - out.reduce((s, x) => s + x, 0);
  const order = raw.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let j = 0; left > 0 && j < order.length; j++, left--) out[order[j][1]]++;
  return Object.fromEntries(keys.map((k, i) => [k, out[i]]));
}

/**
 * Small counts (a few purchases) are dealt out one by one at random by weight, so they don't all land in the
 * biggest group every day; large counts use apportion(). Seeded, so the same day always splits the same way.
 */
export function distribute(total, weights, seed) {
  const n = Math.round(total);
  if (n >= 50 || !seed) return apportion(n, weights);
  const keys = Object.keys(weights);
  const w = keys.map((k) => Math.max(0, weights[k]));
  const sumW = w.reduce((s, x) => s + x, 0);
  const out = Object.fromEntries(keys.map((k) => [k, 0]));
  if (!sumW || n <= 0) return out;
  const rnd = generator(seed);
  for (let i = 0; i < n; i++) {
    let u = rnd() * sumW, j = 0;
    while (j < w.length - 1 && u >= w[j]) { u -= w[j]; j++; }
    out[keys[j]]++;
  }
  return out;
}

/** Splits several metrics at once: metrics = { impressions: total, … }, weights = { impressions: {key: w}, … }. */
function split(totals, weights, seed) {
  const keys = new Set(Object.values(weights).flatMap((w) => Object.keys(w)));
  const parts = Object.fromEntries([...keys].map((k) => [k, {}]));
  for (const [metric, total] of Object.entries(totals)) {
    const w = weights[metric] ?? weights.impressions;
    const a = distribute(total, w, seed && `${seed}|${metric}`);
    for (const k of keys) parts[k][metric] = a[k] ?? 0;
  }
  return parts;
}

/**
 * Age and gender weights of an ad set's delivery: the system shows ads more to people who fit (size × (0.5 + fit)),
 * they click by fit again, and convert by fit once more.
 */
export function demographicWeights(market, targeting = {}) {
  const broad = targeting.advantageAudience || targeting.lookalike;
  const cells = broad ? matchingCells(market, {}) : matchingCells(market, targeting);
  const pc = market.persona?.cells ?? {};
  const by = { age: { impressions: {}, clicks: {}, result: {} }, gender: { impressions: {}, clicks: {}, result: {} } };
  for (const c of cells) {
    const fit = pc[`${c.age}|${c.gender}`] ?? 0;
    const imp = c.size * (0.5 + fit);
    const clk = imp * (0.5 + fit);
    const res = clk * (0.5 + fit);
    for (const [dim, key] of [['age', c.age], ['gender', c.gender]]) {
      by[dim].impressions[key] = (by[dim].impressions[key] ?? 0) + imp;
      by[dim].clicks[key] = (by[dim].clicks[key] ?? 0) + clk;
      by[dim].result[key] = (by[dim].result[key] ?? 0) + res;
    }
  }
  return by;
}

/**
 * placementWeights: { placement: { impressions, spend, clicks, result } } of expected values for the day.
 * Returns { placement, age, gender }, each { key: { impressions, spend, clicks, result } }.
 */
export function breakdown(totals, placementWeights, market, targeting, seed) {
  const t = { impressions: totals.impressions, spend: totals.spend, clicks: totals.clicks, result: totals.result };
  const pw = { impressions: {}, spend: {}, clicks: {}, result: {} };
  for (const [p, v] of Object.entries(placementWeights)) for (const m of Object.keys(pw)) pw[m][p] = v[m];
  const demo = demographicWeights(market, targeting);
  const withSpend = (w) => ({ ...w, spend: w.impressions });
  const order = (obj, keys) => Object.fromEntries(keys.filter((k) => obj[k]).map((k) => [k, obj[k]]));
  return {
    placement: split(t, pw, seed && `${seed}|placement`),
    age: order(split(t, withSpend(demo.age), seed && `${seed}|age`), AGE_BANDS),
    gender: order(split(t, withSpend(demo.gender), seed && `${seed}|gender`), GENDERS),
  };
}
