// Delivery (SPEC 6.4): placement mix, CPM, impressions, reach, frequency, fatigue, learning.
import { PLACEMENTS, FORMAT_FIT, MODEL } from './defaults.js';

const fitOf = (placement, format) => FORMAT_FIT[placement]?.[format] ?? 0.6;

/**
 * Placement mix for one ad: [{ placement, share, fit, qPenalty }].
 * Advantage+ (placements.advantage): every placement, weighted by availability × fit² (the model pushes the
 * creative where it fits). Manual: only the chosen placements, by availability; a misfit costs Q.
 */
export function placementMix(placements, format, market) {
  const rates = { ...PLACEMENTS, ...(market?.placements ?? {}) };
  const advantage = placements?.advantage !== false;
  const list = advantage ? Object.keys(rates) : (placements?.list ?? []).filter((p) => rates[p]);
  if (!list.length) return [];
  const weights = list.map((p) => (rates[p].avail ?? 1) * (advantage ? fitOf(p, format) ** 2 : 1));
  const total = weights.reduce((s, w) => s + w, 0) || 1;
  return list.map((p, i) => {
    const fit = fitOf(p, format);
    const misfit = !advantage && fit < MODEL.misfitThreshold;
    return { placement: p, share: weights[i] / total, fit, qPenalty: misfit ? MODEL.misfitPenalty : 0 };
  });
}

/** Scarcity factor: below 50 000 people CPM rises linearly from ×1.0 to ×1.8 (at N = 0). */
export function scarcity(N) {
  const t = MODEL.scarcityThreshold;
  if (N >= t) return 1;
  return 1 + (MODEL.scarcityMax - 1) * (1 - Math.max(0, N) / t);
}

/** Relevance factor: 1.35 − 0.5·(0.6·Q + 0.4·F). Good creative and fit make impressions cheaper. */
export function relevance(Q, F) {
  const r = MODEL.relevance;
  return r.base - r.k * (r.wQ * Q + r.wF * F);
}

export function learningFactor(status) {
  if (status === 'learning') return MODEL.learning.factor;
  if (status === 'limited') return MODEL.learning.limitedFactor;
  return 1;
}

/**
 * CPM of one placement and its components (all kept for explanations).
 * ctx: { N, F, Q, competition, season, learning, awareness }
 */
export function cpm(placement, ctx, market) {
  const base = ({ ...PLACEMENTS, ...(market?.placements ?? {}) })[placement].cpm;
  const parts = {
    base,
    competition: ctx.competition ?? 1,
    season: ctx.season ?? 1,
    scarcity: scarcity(ctx.N),
    relevance: relevance(ctx.Q, ctx.F),
    learning: learningFactor(ctx.learning),
    objective: ctx.awareness ? MODEL.awarenessCpmFactor : 1,
  };
  const value = base * parts.competition * parts.season * parts.scarcity * parts.relevance * parts.learning * parts.objective;
  return { value, parts };
}

/** Cumulative reach after I impressions on an audience of N: N·(1 − e^(−I/N)). */
export function reachAfter(I, N) {
  if (N <= 0) return 0;
  return N * (1 - Math.exp(-I / N));
}

/** Frequency = impressions / reach (1 when nothing was shown). */
export function frequency(I, N) {
  const r = reachAfter(I, N);
  return r > 0 ? I / r : 1;
}

/** CTR multiplier from frequency: above 2.5, e^(−0.35·(f − 2.5)). */
export function fatigue(freq) {
  const { threshold, k } = MODEL.fatigue;
  return freq > threshold ? Math.exp(-k * (freq - threshold)) : 1;
}

/** Daily impression cap from the audience size. */
export function impressionCap(N) {
  return Math.max(0, N) * MODEL.maxDailyFrequency;
}

/** Learning state machine (SPEC 6.4): adds today's optimisation events; learning -> active | limited. */
export function afterDelivery(state, day, events, { awareness = false } = {}) {
  if (state.status !== 'learning') return state;
  const L = MODEL.learning;
  const total = state.events + events;
  const age = day - state.startDay + 1; // days of delivery including today
  if (awareness ? age >= L.awarenessDays : (total >= L.events && age >= L.minDays)) return { ...state, events: total, status: 'active' };
  if (age >= L.days) return { ...state, events: total, status: 'limited' };
  return { ...state, events: total };
}
