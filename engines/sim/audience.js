// Audience size N and fit F (SPEC 6.3).
//
// market.population: [{ age: '18-24', gender: 'f', size }]  – people in the whole market, per cell
// market.regions:    { 'Debrecen': 0.12, … }                – share of the population per region (sums to 1)
// market.interests:  { 'Kenyér és pékáru': 0.08, … }        – share of people with each interest
// market.persona:    { cells: { '25-34|f': 0.9, … }, interests: { 'Kenyér és pékáru': 0.9 }, regions: { 'Debrecen': 1 } }
//
// targeting: { regions?: [..], ages?: [..], genders?: [..], interests?: [..], narrow?: [..],
//              advantageAudience?: bool, lookalike?: { percent: 1–10 } }
import { AGE_BANDS, GENDERS, MODEL } from './defaults.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const cellKey = (c) => `${c.age}|${c.gender}`;

/** Share of the market living in the targeted regions (all when none given). */
export function regionShare(market, regions) {
  const all = market.regions ?? {};
  if (!regions?.length || !Object.keys(all).length) return 1;
  return regions.reduce((s, r) => s + (all[r] ?? 0), 0);
}

/** Persona weight of the targeted regions, weighted by their population (1 when the persona has no regions). */
export function regionFit(market, regions) {
  const pw = market.persona?.regions;
  const all = market.regions ?? {};
  if (!pw || !Object.keys(pw).length) return 1;
  const list = regions?.length ? regions : Object.keys(all);
  const total = list.reduce((s, r) => s + (all[r] ?? 0), 0);
  if (!total) return 0;
  return list.reduce((s, r) => s + (all[r] ?? 0) * (pw[r] ?? 0), 0) / total;
}

/** Population cells matching the age and gender targeting. */
export function matchingCells(market, targeting = {}) {
  const ages = targeting.ages?.length ? targeting.ages : AGE_BANDS;
  const genders = targeting.genders?.length ? targeting.genders : GENDERS;
  return (market.population ?? []).filter((c) => ages.includes(c.age) && genders.includes(c.gender));
}

/** Share of people with at least one of the interests (OR), assuming independent interests. */
export function interestCoverage(market, interests) {
  if (!interests?.length) return 1;
  const miss = interests.reduce((p, i) => p * (1 - clamp01(market.interests?.[i] ?? 0)), 1);
  return 1 - miss;
}

/**
 * Coverage-weighted persona weight of the chosen interests: how relevant the interest targeting is.
 * 0 when no interests are chosen (broad targeting neither helps nor hurts the fit).
 */
export function interestRelevance(market, interests) {
  if (!interests?.length) return 0;
  const pw = market.persona?.interests ?? {};
  let w = 0, sum = 0;
  for (const i of interests) {
    const c = clamp01(market.interests?.[i] ?? 0);
    w += c * (pw[i] ?? 0);
    sum += c;
  }
  return sum ? w / sum : 0;
}

/**
 * Returns { N, F, parts } for a targeting. parts keeps the factors for explanations (SPEC 6.7).
 */
export function audience(market, targeting = {}) {
  const share = regionShare(market, targeting.regions);
  const rFit = regionFit(market, targeting.regions);
  const totalPop = (market.population ?? []).reduce((s, c) => s + c.size, 0);
  const regionPop = totalPop * share;

  // Lookalike (SPEC 6.3): size from the percentage, fit from a fixed scale; interests are ignored.
  if (targeting.lookalike?.percent) {
    const p = Math.min(10, Math.max(1, targeting.lookalike.percent));
    const [f1, f10] = MODEL.lookalikeFit;
    const F = f1 + ((p - 1) / 9) * (f10 - f1);
    const N = Math.round(regionPop * (p / 100));
    return { N, F, parts: { kind: 'lookalike', percent: p, regionPop: Math.round(regionPop), regionFit: rFit, cellFit: null, interestRelevance: null, advantage: false } };
  }

  const cells = matchingCells(market, targeting);
  const cellPop = cells.reduce((s, c) => s + c.size, 0) * share;
  const coverage = interestCoverage(market, targeting.interests) * (targeting.narrow?.length ? interestCoverage(market, targeting.narrow) : 1);
  let N = cellPop * coverage;

  const pc = market.persona?.cells ?? {};
  const cellFit = cells.length
    ? cells.reduce((s, c) => s + c.size * (pc[cellKey(c)] ?? 0), 0) / cells.reduce((s, c) => s + c.size, 0)
    : 0;
  const rel = interestRelevance(market, [...(targeting.interests ?? []), ...(targeting.narrow ?? [])]);
  const base = cellFit * rFit;
  let F = clamp01(base + MODEL.interestFitWeight * rel * (1 - base));

  const advantage = Boolean(targeting.advantageAudience);
  if (advantage) {
    N = N + MODEL.advantageAudienceSpread * Math.max(0, regionPop - N);
    // Pulls F towards the persona: +0.1, but never above 0.9 (and never lowers an already higher fit).
    if (F < MODEL.advantageAudienceFitMax) F = Math.min(MODEL.advantageAudienceFitMax, F + MODEL.advantageAudienceFitBonus);
  }
  return {
    N: Math.round(N),
    F,
    parts: { kind: 'custom', regionPop: Math.round(regionPop), coverage, regionFit: rFit, cellFit, interestRelevance: rel, advantage },
  };
}
