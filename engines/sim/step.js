// One simulated day (SPEC 6.1–6.6): takes the workspace's campaigns and yesterday's state, returns today's
// rows (campaign / ad set / ad) with the factors behind every number, and the new state.
// Pure: no I/O, no clock, no Math.random. The function that steps a workspace (F3) stores rows and state.
//
// campaign: { id, name, objective, on, budget?: { type: 'daily', amount } (Advantage+ campaign budget),
//             abTest?: bool, adsets: [adset] }
// adset:    { id, name, on, budget?: { type: 'daily'|'lifetime', amount }, start?, end?, optimization?,
//             location?, targeting, placements: { advantage: true } | { advantage: false, list: [...] }, ads: [ad] }
// ad:       { id, name, on, format, q (0–1, from the creative review), creativeKey? }
import { MODEL, OBJECTIVES } from './defaults.js';
import { audience } from './audience.js';
import { placementMix, cpm, reachAfter, frequency, fatigue, impressionCap, afterDelivery } from './delivery.js';
import { expectedResults, optimizedEvent, TASK_METRIC } from './results.js';
import { adsetDailyBudget, splitCampaignBudget, splitAbBudget, fitToAccount } from './budget.js';
import { lognormal, roundStochastic } from './rng.js';
import { followersFromAds } from './organic.js';
import { breakdown } from './breakdown.js';

const METRICS = ['clicks', 'engagements', 'leads', 'purchases', 'installs'];
const stable = (x) => JSON.stringify(x, Object.keys(flatKeys(x)).sort());
function flatKeys(x, acc = {}) {
  if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { acc[k] = 1; flatKeys(v, acc); }
  return acc;
}

/** ISO date of a day index from the market's start date (UTC, no time zones involved). */
export function dateOf(market, day) {
  const d = new Date(`${market.startDate ?? '2026-01-05'}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + day);
  return d.toISOString().slice(0, 10);
}

/** Season multiplier of a date: market.season = [{ from, to, factor }]. */
export function seasonOf(market, date) {
  return (market.season ?? []).reduce((f, s) => (date >= s.from && date <= s.to ? f * s.factor : f), 1);
}

/** Conversion multiplier of the weekday: market.weekdayConversion = [Mon … Sun]. */
export function weekdayOf(market, date) {
  const dow = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  return market.weekdayConversion?.[dow] ?? 1;
}

const adShareWeight = (q) => (0.2 + Math.max(0, Math.min(1, q ?? 0.5))) ** MODEL.adShareExponent;
const activeOn = (x, day) => x.on !== false && (x.start == null || day >= x.start) && (x.end == null || day <= x.end);
const sum = (rows, k) => rows.reduce((s, r) => s + (r[k] ?? 0), 0);

/**
 * input: { market, workspaceId, day, campaigns, state, budgetLeft }
 * returns: { day, date, rows: { campaigns, adsets, ads }, totals, state }
 */
export function simulateDay({ market, workspaceId, day, campaigns, state = {}, budgetLeft = null }) {
  const date = dateOf(market, day);
  const season = seasonOf(market, date);
  const weekday = weekdayOf(market, date);
  const competition = market.competition ?? 1;
  const next = {
    adsets: { ...(state.adsets ?? {}) },
    ads: { ...(state.ads ?? {}) },
    campaigns: { ...(state.campaigns ?? {}) },
  };

  // 1. Planned spend per ad set.
  const planned = {};
  const live = [];
  for (const c of campaigns ?? []) {
    if (c.on === false) continue;
    const sets = (c.adsets ?? []).filter((a) => activeOn(a, day) && (a.ads ?? []).some((ad) => ad.on !== false));
    if (!sets.length) continue;
    const ids = sets.map((a) => a.id);
    let split;
    const ownBudgets = () => sets.reduce((s, a) => s + adsetDailyBudget(a, day, state.adsets?.[a.id]?.spent ?? 0), 0);
    if (c.abTest) split = splitAbBudget(c.budget?.amount ?? ownBudgets(), ids);
    else if (c.budget?.amount) split = splitCampaignBudget(c.budget.amount, ids, state.campaigns?.[c.id]?.prev ?? {});
    else split = Object.fromEntries(sets.map((a) => [a.id, adsetDailyBudget(a, day, state.adsets?.[a.id]?.spent ?? 0)]));
    Object.assign(planned, split);
    for (const a of sets) live.push({ campaign: c, adset: a });
  }
  const fitted = fitToAccount(planned, budgetLeft);

  const adRows = [];
  const adsetRows = [];

  // 2. Each live ad set.
  for (const { campaign, adset } of live) {
    const aud = audience(market, adset.targeting ?? {});
    const N = Math.max(1, aud.N);
    const optimized = optimizedEvent(campaign.objective, adset.optimization);
    const awareness = optimized === 'reach';
    const tracked = [...new Set([optimized, TASK_METRIC[market.goal]])].filter((k) => ['leads', 'purchases', 'installs'].includes(k));

    const prev = state.adsets?.[adset.id];
    const audienceKey = stable(adset.targeting ?? {});
    const sigKey = stable({
      t: adset.targeting ?? {}, o: optimized, p: adset.placements ?? {},
      ads: (adset.ads ?? []).filter((x) => x.on !== false).map((x) => x.creativeKey ?? `${x.id}|${x.format}|${x.q}`),
    });
    const configured = campaign.budget?.amount ?? adset.budget?.amount ?? 0;
    const budgetJump = prev?.configured > 0 && Math.abs(configured / prev.configured - 1) > MODEL.significantBudgetChange;
    const restart = !prev || prev.sigKey !== sigKey || budgetJump;
    const learning = restart ? { status: 'learning', startDay: day, events: 0 } : { ...prev.learning };
    let I_aud = prev && prev.audienceKey === audienceKey ? prev.I_aud : 0;

    const ads = (adset.ads ?? []).filter((x) => x.on !== false);
    const wsum = ads.reduce((s, x) => s + adShareWeight(x.q), 0) || 1;
    const budget = fitted.planned[adset.id] ?? 0;

    // First pass: impressions per ad and placement before the audience cap.
    const plans = ads.map((ad) => {
      const share = adShareWeight(ad.q) / wsum;
      const mix = placementMix(adset.placements, ad.format, market);
      const pl = mix.map((m) => {
        const Q = Math.max(0, (ad.q ?? 0.5) - m.qPenalty);
        const price = cpm(m.placement, { N, F: aud.F, Q, competition, season, learning: learning.status, awareness }, market);
        return { ...m, Q, cpm: price.value, cpmParts: price.parts };
      });
      const blended = pl.reduce((s, p) => s + p.share * p.cpm, 0) || 1;
      const noise = lognormal(`${workspaceId}|${ad.id}|${day}|imps`, MODEL.noiseSigma);
      const impressions = (budget * share / blended) * 1000 * noise;
      return { ad, share, pl, blended, impressions };
    });
    const planned_imps = plans.reduce((s, p) => s + p.impressions, 0);
    const cap = impressionCap(N);
    const capK = planned_imps > cap ? cap / planned_imps : 1;

    let setImps = 0;
    const byPlacement = {}; // expected values per placement, the weights of the placement breakdown
    for (const p of plans) {
      const impressions = p.impressions * capK;
      const ad = p.ad;
      const prevAd = state.ads?.[ad.id];
      const creativeKey = ad.creativeKey ?? `${ad.id}|${ad.format}|${ad.q}`;
      const I_cre0 = prevAd && prevAd.creativeKey === creativeKey && prevAd.audienceKey === audienceKey ? prevAd.I_cre : 0;
      const freq = frequency(I_cre0 + impressions, N);
      const fat = fatigue(freq);

      const exp = Object.fromEntries(METRICS.map((m) => [m, 0]));
      // Spend follows the budget (the noise moves the price per impression, not the money); the audience cap
      // can leave part of it unspent.
      const spend = budget * p.share * capK;
      for (const pl of p.pl) {
        const imps = impressions * pl.share;
        const r = expectedResults({ placement: pl.placement, impressions: imps, Q: pl.Q, F: aud.F, fatigue: fat, optimized, location: adset.location, product: market.product, weekday, tracked }, market);
        for (const m of METRICS) exp[m] += r[m];
        const bp = (byPlacement[pl.placement] ??= { impressions: 0, spend: 0, clicks: 0, result: 0 });
        bp.impressions += imps;
        bp.spend += spend * pl.share * (pl.cpm / p.blended);
        bp.clicks += r.clicks;
        bp.result += optimized === 'reach' ? imps : (r[optimized] ?? 0);
      }
      const noisy = Object.fromEntries(METRICS.map((m) => [m, roundStochastic(exp[m] * lognormal(`${workspaceId}|${ad.id}|${day}|${m}`, MODEL.noiseSigma), `${workspaceId}|${ad.id}|${day}|${m}|round`)]));
      const imps = Math.round(impressions);
      setImps += imps;
      next.ads[ad.id] = { creativeKey, audienceKey, I_cre: I_cre0 + imps };
      adRows.push({
        id: ad.id, name: ad.name, adsetId: adset.id, campaignId: campaign.id,
        impressions: imps, spend: Math.round(spend), ...noisy,
        revenue: Math.round(noisy.purchases * (market.product?.price ?? 0)),
        frequency: freq,
        factors: {
          Q: ad.q ?? 0.5, share: p.share, fatigue: fat, frequency: freq,
          placements: p.pl.map((x) => ({ placement: x.placement, share: x.share, fit: x.fit, qPenalty: x.qPenalty, cpm: x.cpm })),
          cpm: p.blended, cpmParts: p.pl[0]?.cpmParts,
        },
      });
    }

    const myAds = adRows.filter((r) => r.adsetId === adset.id);
    const reachToday = Math.round(reachAfter(I_aud + setImps, N) - reachAfter(I_aud, N));
    I_aud += setImps;
    const totals = Object.fromEntries(['impressions', 'spend', 'revenue', ...METRICS].map((k) => [k, sum(myAds, k)]));
    const events = optimized === 'reach' ? reachToday : totals[optimized];
    const learningAfter = setImps > 0 ? afterDelivery(learning, day, events, { awareness }) : learning;
    const spentBefore = prev?.spent ?? 0;

    // Impression-weighted; a plain average when nothing was shown today.
    const w = (f) => (setImps ? myAds.reduce((s, r) => s + r.impressions * f(r), 0) / setImps : (myAds.length ? myAds.reduce((s, r) => s + f(r), 0) / myAds.length : 0));
    const misfitShare = w((r) => r.factors.placements.reduce((s, x) => s + (x.qPenalty ? x.share : 0), 0));
    const cpmParts = myAds[0]?.factors.cpmParts ?? null;

    next.adsets[adset.id] = {
      sigKey, audienceKey, configured, learning: learningAfter, I_aud,
      spent: spentBefore + totals.spend,
      cumReach: Math.round(reachAfter(I_aud, N)),
    };
    adsetRows.push({
      id: adset.id, name: adset.name, campaignId: campaign.id, optimized,
      status: learningAfter.status, ...totals, reach: reachToday,
      cumReach: Math.round(reachAfter(I_aud, N)), frequency: frequency(I_aud, N),
      result: optimized === 'reach' ? reachToday : totals[optimized],
      breakdown: breakdown({ ...totals, result: optimized === 'reach' ? reachToday : totals[optimized] }, byPlacement, market, adset.targeting ?? {}, `${workspaceId}|${adset.id}|${day}`),
      factors: {
        N, F: aud.F, audience: aud.parts, Qavg: w((r) => r.factors.Q), fatigue: w((r) => r.factors.fatigue),
        frequency: frequency(I_aud, N), learning: learning.status, learningAfter: learningAfter.status, restarted: restart && Boolean(prev),
        budgetJump, capped: capK < 1, cap: Math.round(cap), plannedBudget: Math.round(budget), accountScaled: fitted.scaled,
        misfitShare, cpm: totals.impressions ? (totals.spend / totals.impressions) * 1000 : 0, cpmParts, season, weekday,
        objectiveMatchesTask: !market.goal || TASK_METRIC[market.goal] === TASK_METRIC[campaign.objective],
      },
    });
  }

  // 3. Campaign rows, and yesterday's per-ad-set results for the Advantage+ budget split.
  const campaignRows = [];
  for (const c of campaigns ?? []) {
    const sets = adsetRows.filter((r) => r.campaignId === c.id);
    if (!sets.length) continue;
    next.campaigns[c.id] = { prev: Object.fromEntries(sets.map((s) => [s.id, { spend: s.spend, results: s.result }])) };
    const totals = Object.fromEntries(['impressions', 'spend', 'revenue', 'reach', ...METRICS].map((k) => [k, sum(sets, k)]));
    const event = OBJECTIVES[c.objective]?.event ?? 'clicks';
    campaignRows.push({ id: c.id, name: c.name, objective: c.objective, ...totals, result: event === 'reach' ? totals.reach : totals[event] });
  }

  const all = Object.fromEntries(['impressions', 'spend', 'revenue', 'reach', ...METRICS].map((k) => [k, sum(campaignRows, k)]));
  const adFollowers = (campaigns ?? []).reduce((s, c) => s + followersFromAds(sum(campaignRows.filter((r) => r.id === c.id), 'engagements'), c.objective), 0);
  return { day, date, rows: { campaigns: campaignRows, adsets: adsetRows, ads: adRows }, totals: { ...all, adFollowers }, state: next };
}

/** Runs consecutive days with fixed settings (CLI, tests). Returns the list of day results. */
export function simulateDays({ market, workspaceId, campaigns, days, budget = null, from = 0, state = {} }) {
  const out = [];
  let left = budget;
  for (let d = from; d < from + days; d++) {
    const r = simulateDay({ market, workspaceId, day: d, campaigns: typeof campaigns === 'function' ? campaigns(d) : campaigns, state, budgetLeft: left });
    state = r.state;
    if (left != null) left -= r.totals.spend;
    out.push(r);
  }
  return out;
}
