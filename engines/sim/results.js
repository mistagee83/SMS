// Results from impressions (SPEC 6.5): clicks, conversions, interactions, revenue. Expected values; the noise
// and rounding happen in step.js.
import { PLACEMENTS, CONVERSION, OFFSITE_LANDING_QUALITY, OBJECTIVES, OPTIMIZATIONS, MODEL } from './defaults.js';

/** The event an ad set optimises for: its optimisation choice, else its campaign objective's default. */
export function optimizedEvent(objective, optimization) {
  return OPTIMIZATIONS[optimization] ?? OBJECTIVES[objective]?.event ?? 'clicks';
}

/** ×1.25 for the optimised event, ×0.8 for the others (reach is not scaled: it follows impressions). */
export function goalFactor(event, optimized) {
  if (event === 'reach') return 1;
  return event === optimized ? MODEL.goalMatch : MODEL.goalMiss;
}

/** Conversion type a conversion location produces for an optimised event. */
export function conversionKinds(location) {
  return CONVERSION[location] ?? CONVERSION.website;
}

/**
 * Expected results of one ad on one placement for one day.
 * args: { placement, impressions, Q, F, fatigue, optimized, location, product, weekday, tracked? }
 */
export function expectedResults(args, market) {
  const rate = ({ ...PLACEMENTS, ...(market?.placements ?? {}) })[args.placement];
  const Q = Math.max(0, Math.min(1, args.Q));
  const F = args.F;
  const clicks = args.impressions * rate.ctr * (0.4 + 1.2 * Q) * (0.5 + F) * args.fatigue * goalFactor('clicks', args.optimized)
    * (args.optimized === 'reach' ? MODEL.awarenessIntent : 1);
  const engagements = args.impressions * rate.eng * (0.3 + 1.4 * Q) * goalFactor('engagements', args.optimized);

  const kinds = conversionKinds(args.location);
  const onsite = (args.location ?? 'website') === 'website';
  const landing = onsite ? (args.product?.landingQuality ?? 0.6) : OFFSITE_LANDING_QUALITY;
  const offer = args.product?.offerStrength ?? 0.6;
  const perClick = landing * offer * (0.5 + F) * rate.cvr * (args.weekday ?? 1);
  // Only tracked conversion events are counted (the business measures what it sells: purchases for a shop,
  // leads for a service); args.tracked lists them, all are counted when it is missing.
  const tracked = (kind) => !args.tracked || args.tracked.includes(kind);
  const conv = (kind) => (tracked(kind) ? clicks * (kinds[kind] ?? 0) * perClick * goalFactor(kind, args.optimized) : 0);

  return { clicks, engagements, leads: conv('leads'), purchases: conv('purchases'), installs: conv('installs') };
}

/** The headline result of an ad set: what it optimises for (SPEC 4.1 „Eredmények”). */
export function resultOf(row, optimized) {
  return row[optimized] ?? 0;
}

/** The task's key metric (SPEC 6.5 „Cél-illesztés”): what the teacher's goal counts. */
export const TASK_METRIC = {
  awareness: 'reach', traffic: 'clicks', engagement: 'engagements', leads: 'leads', app: 'installs', sales: 'purchases',
};
