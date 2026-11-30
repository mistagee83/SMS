// Organic model (SPEC 6.8): reach, interactions and followers of posts.
import { MODEL } from './defaults.js';
import { lognormal, roundStochastic } from './rng.js';
import { distribute } from './breakdown.js';

/**
 * post: { id, surface: 'fb'|'ig', type: 'reels'|'carousel'|'image'|'text'|'story', hour, q }
 * ctx:  { followers: { fb, ig }, activeHours: [..], sameDayIndex (1-based, posts on that surface that day),
 *         rates?: { fb, ig }, typeFactors?: {..}, seed }
 */
export function postResults(post, ctx) {
  const O = MODEL.organic;
  const rate = (ctx.rates ?? O.rate)[post.surface] ?? O.rate.fb;
  const followers = ctx.followers?.[post.surface] ?? 0;
  const timeFactor = (ctx.activeHours ?? []).includes(post.hour) ? O.activeHourFactor : O.inactiveHourFactor;
  const Q = Math.max(0, Math.min(1, post.q ?? 0.5));
  const qFactor = 0.6 + 0.8 * Q;
  const extra = Math.max(0, (ctx.sameDayIndex ?? 1) - O.sameDayFreePosts);
  const freqPenalty = O.sameDayPenalty ** extra;
  const typeFactor = ({ ...O.type, ...(ctx.typeFactors ?? {}) })[post.type] ?? 1;
  const noise = lognormal(`${ctx.seed}|organic|${post.id}`, MODEL.noiseSigma);

  const community = ctx.community ?? 1; // replies to comments (SPEC 7.4)
  const reach = Math.round(followers * rate * timeFactor * qFactor * freqPenalty * typeFactor * community * noise);
  const engagements = Math.round(reach * (O.engRate[post.type] ?? 0.04) * (0.3 + 1.4 * Q));
  const newFollowers = roundStochastic(engagements * O.followPerEngagement + reach * O.followPerReach * (post.type === 'reels' ? 2 : 1), `${ctx.seed}|follow|${post.id}`);
  return { reach, engagements, newFollowers, factors: { rate, followers, timeFactor, qFactor, freqPenalty, typeFactor, community, noise } };
}

/** Followers gained from ad interactions (stronger with the Interakció objective). */
export function followersFromAds(engagements, objective) {
  const O = MODEL.organic;
  return Math.round(engagements * (objective === 'engagement' ? O.followPerAdEngagementEngagementGoal : O.followPerAdEngagement));
}

/** How interactions split by kind (SPEC 5.3), per post type. */
export const INTERACTION_MIX = {
  default: { reactions: 0.7, comments: 0.12, shares: 0.1, saves: 0.08 },
  reels: { reactions: 0.62, comments: 0.1, shares: 0.16, saves: 0.12 },
  carousel: { reactions: 0.6, comments: 0.1, shares: 0.1, saves: 0.2 },
  story: { reactions: 0.8, comments: 0.2, shares: 0, saves: 0 },
};

/**
 * One day of organic posting (SPEC 6.8). posts: [{ id, surface: 'fb'|'ig', type, hour, q }] scheduled for the
 * day; followers: { fb, ig } at the start of the day; adFollowers: followers gained from ads that day
 * (split 60/40 between Facebook and Instagram). Returns per-post results and the followers at the end of the day.
 */
export function organicDay({ market, workspaceId, day, posts = [], followers, adFollowers = 0, community = 1 }) {
  const start = { fb: followers?.fb ?? market.organic?.followers?.fb ?? 0, ig: followers?.ig ?? market.organic?.followers?.ig ?? 0 };
  const sorted = [...posts].sort((a, b) => (a.hour ?? 12) - (b.hour ?? 12) || String(a.id).localeCompare(String(b.id)));
  const count = { fb: 0, ig: 0 };
  const results = sorted.map((p) => {
    count[p.surface] = (count[p.surface] ?? 0) + 1;
    const r = postResults(p, {
      followers: start, activeHours: market.organic?.activeHours ?? [], sameDayIndex: count[p.surface],
      rates: market.organic?.rates, typeFactors: market.organic?.typeFactors, seed: `${workspaceId}|${day}`, community,
    });
    const mix = INTERACTION_MIX[p.type] ?? INTERACTION_MIX.default;
    const kinds = distribute(r.engagements, mix, `${workspaceId}|${day}|${p.id}|kinds`);
    return { id: p.id, surface: p.surface, type: p.type, hour: p.hour ?? 12, reach: r.reach, engagements: r.engagements, ...kinds, newFollowers: r.newFollowers, factors: r.factors };
  });
  const gain = { fb: 0, ig: 0 };
  for (const r of results) gain[r.surface] += r.newFollowers;
  gain.fb += Math.round(adFollowers * 0.6);
  gain.ig += adFollowers - Math.round(adFollowers * 0.6);
  const end = { fb: start.fb + gain.fb, ig: start.ig + gain.ig };
  const sum = (k) => results.reduce((s, r) => s + r[k], 0);
  return {
    posts: results, followers: end, gained: gain,
    totals: { posts: results.length, reach: sum('reach'), engagements: sum('engagements'), newFollowers: gain.fb + gain.ig },
  };
}
