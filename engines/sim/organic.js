// Organic model (SPEC 6.8): reach, interactions and followers of posts.
import { MODEL } from './defaults.js';
import { lognormal } from './rng.js';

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

  const reach = Math.round(followers * rate * timeFactor * qFactor * freqPenalty * typeFactor * noise);
  const engagements = Math.round(reach * (O.engRate[post.type] ?? 0.04) * (0.3 + 1.4 * Q));
  const newFollowers = Math.round(engagements * O.followPerEngagement);
  return { reach, engagements, newFollowers, factors: { rate, followers, timeFactor, qFactor, freqPenalty, typeFactor, noise } };
}

/** Followers gained from ad interactions (stronger with the Interakció objective). */
export function followersFromAds(engagements, objective) {
  const O = MODEL.organic;
  return Math.round(engagements * (objective === 'engagement' ? O.followPerAdEngagementEngagementGoal : O.followPerAdEngagement));
}
