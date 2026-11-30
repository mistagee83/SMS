// Default market rates and model constants (SPEC 6.). Plain data; every formula reads its numbers from here,
// so tuning never touches the logic. A task (market) may override any rate.
// (SPEC 6.2 names this file defaults.json; it is a JS module so the browser and Node import it the same way.)

export const AGE_BANDS = ['18-24', '25-34', '35-44', '45-54', '55-64', '65+'];
export const GENDERS = ['f', 'm'];

/** Placements (SPEC 4.2). cpm in Ft; ctr = link click rate; eng = interaction rate; cvr = conversion quality factor. */
export const PLACEMENTS = {
  fb_feed:          { label: 'Facebook hírfolyam',       cpm: 900,  ctr: 0.012, eng: 0.030, cvr: 1.00, avail: 1.00 },
  fb_stories:       { label: 'Facebook-történetek',      cpm: 750,  ctr: 0.006, eng: 0.012, cvr: 0.85, avail: 0.45 },
  fb_reels:         { label: 'Facebook Reels',           cpm: 650,  ctr: 0.005, eng: 0.045, cvr: 0.75, avail: 0.40 },
  ig_feed:          { label: 'Instagram hírfolyam',      cpm: 1100, ctr: 0.009, eng: 0.040, cvr: 0.95, avail: 0.80 },
  ig_stories:       { label: 'Instagram-történetek',     cpm: 850,  ctr: 0.006, eng: 0.015, cvr: 0.85, avail: 0.70 },
  ig_reels:         { label: 'Instagram Reels',          cpm: 700,  ctr: 0.005, eng: 0.050, cvr: 0.75, avail: 0.65 },
  ig_explore:       { label: 'Instagram Felfedezés',     cpm: 800,  ctr: 0.006, eng: 0.030, cvr: 0.80, avail: 0.25 },
  messenger:        { label: 'Messenger',                cpm: 600,  ctr: 0.004, eng: 0.008, cvr: 0.80, avail: 0.20 },
  audience_network: { label: 'Audience Network',         cpm: 350,  ctr: 0.009, eng: 0.004, cvr: 0.40, avail: 0.50 },
};

/** Creative formats and how well each fits each placement (0–1). Missing = 0.6. */
export const FORMATS = {
  image_square:    { label: 'Négyzetes kép' },
  image_landscape: { label: 'Fekvő kép' },
  image_vertical:  { label: 'Álló kép' },
  video_vertical:  { label: 'Álló videó' },
  video_landscape: { label: 'Fekvő videó' },
  carousel:        { label: 'Körhinta' },
  collection:      { label: 'Gyűjtemény' },
};
const FEED = { image_square: 1, image_landscape: 0.95, image_vertical: 0.8, video_vertical: 0.75, video_landscape: 0.9, carousel: 1, collection: 0.9 };
const STORY = { image_square: 0.45, image_landscape: 0.3, image_vertical: 1, video_vertical: 1, video_landscape: 0.35, carousel: 0.55, collection: 0.4 };
const REELS = { image_square: 0.25, image_landscape: 0.2, image_vertical: 0.6, video_vertical: 1, video_landscape: 0.3, carousel: 0.3, collection: 0.25 };
export const FORMAT_FIT = {
  fb_feed: FEED, ig_feed: FEED,
  fb_stories: STORY, ig_stories: STORY,
  fb_reels: REELS, ig_reels: REELS,
  ig_explore: { ...FEED, video_vertical: 0.9 },
  messenger: { image_square: 0.9, image_landscape: 0.8, image_vertical: 0.6, video_vertical: 0.5, video_landscape: 0.7, carousel: 0.85, collection: 0.4 },
  audience_network: { image_square: 0.85, image_landscape: 0.9, image_vertical: 0.7, video_vertical: 0.7, video_landscape: 0.9, carousel: 0.6, collection: 0.4 },
};

/** Campaign objectives (SPEC 4.2). event = what delivery optimises for by default. */
export const OBJECTIVES = {
  awareness:  { label: 'Ismertség',              event: 'reach' },
  traffic:    { label: 'Forgalom',               event: 'clicks' },
  engagement: { label: 'Interakció',             event: 'engagements' },
  leads:      { label: 'Potenciális ügyfelek',   event: 'leads' },
  app:        { label: 'Alkalmazás-promóció',    event: 'installs' },
  sales:      { label: 'Értékesítés',            event: 'purchases' },
};

/** Optimisation choices (SPEC 4.2 „Teljesítménycél”) -> the event they optimise. */
export const OPTIMIZATIONS = {
  reach: 'reach', impressions: 'reach', link_clicks: 'clicks', landing_page_views: 'clicks',
  engagements: 'engagements', leads: 'leads', purchases: 'purchases', installs: 'installs', conversations: 'leads',
};

/** Conversion base rates per click, at landing quality = offer = 1 and fit = 0.5. */
export const CONVERSION = {
  website:      { leads: 0.10, purchases: 0.06, installs: 0.00 },
  instant_form: { leads: 0.14, purchases: 0.00, installs: 0.00 },
  messenger:    { leads: 0.12, purchases: 0.02, installs: 0.00 },
  call:         { leads: 0.08, purchases: 0.01, installs: 0.00 },
  app:          { leads: 0.00, purchases: 0.02, installs: 0.12 },
};
/** Instant forms and messenger don't use the landing page; their "landing quality" is fixed. */
export const OFFSITE_LANDING_QUALITY = 0.8;

export const MODEL = {
  // 6.3
  advantageAudienceSpread: 0.5,   // Advantage+ reaches half of the gap to the whole regional population
  advantageAudienceFitBonus: 0.1,
  advantageAudienceFitMax: 0.9,
  interestFitWeight: 0.35,
  lookalikeFit: [0.85, 0.6],      // at 1% and 10%
  // 6.4
  scarcityThreshold: 50000,
  scarcityMax: 1.8,
  relevance: { base: 1.35, k: 0.5, wQ: 0.6, wF: 0.4 },
  learning: { events: 50, days: 7, minDays: 3, factor: 1.25, limitedFactor: 1.15, awarenessDays: 2 }, // minDays: learning never ends sooner
  significantBudgetChange: 0.2,   // ±20% daily budget change restarts learning
  maxDailyFrequency: 1.5,
  fatigue: { threshold: 2.5, k: 0.35 },
  misfitThreshold: 0.5,           // manual placement with fit below this costs Q
  misfitPenalty: 0.15,
  awarenessIntent: 0.3,          // …but those people click half as often (low-intent delivery)
  awarenessCpmFactor: 0.55,      // reach/impression optimisation buys the cheapest impressions
  // 6.5
  goalMatch: 1.25,
  goalMiss: 0.8,
  noiseSigma: 0.12,
  adShareExponent: 2,             // ads in an ad set share delivery by (0.2 + Q)^2
  // 6.8
  organic: {
    rate: { fb: 0.04, ig: 0.08 },
    activeHourFactor: 1.3, inactiveHourFactor: 0.8,
    sameDayFreePosts: 2, sameDayPenalty: 0.75,
    type: { reels: 1.4, carousel: 1.15, image: 1.0, text: 0.7, story: 0.9 },
    engRate: { reels: 0.07, carousel: 0.06, image: 0.05, text: 0.03, story: 0.02 },
    followPerEngagement: 0.05,
    followPerReach: 0.002,         // people outside the followers who see a post and follow (reels reach most of them)
    followPerAdEngagement: 0.005,
    followPerAdEngagementEngagementGoal: 0.01,
  },
};
