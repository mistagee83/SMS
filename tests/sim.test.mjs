// Simulation engine (SPEC 6.): formula tests and "story" tests – the lessons the model must teach.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  audience, scarcity, relevance, reachAfter, frequency, fatigue, placementMix, cpm,
  splitCampaignBudget, fitToAccount, adsetDailyBudget, compare, normalCdf, postResults,
  simulateDay, simulateDays, explainAdset, lognormal, dateOf, weekdayOf, MODEL, fmt, apportion, organicDay,
} from '../engines/sim/index.js';

const market = JSON.parse(readFileSync(new URL('../samples/tasks/morzsa-pekseg.json', import.meta.url), 'utf8'));

const adset = (over = {}) => ({
  id: 's1', name: 'Teszt', on: true, budget: { type: 'daily', amount: 4000 },
  optimization: 'purchases', location: 'website',
  targeting: { regions: ['Kalászd'], ages: ['25-34', '35-44', '45-54'] },
  placements: { advantage: true },
  ads: [{ id: 'a1', name: 'Kép', on: true, format: 'image_square', q: 0.7 }],
  ...over,
});
const campaign = (over = {}, setOver = {}) => ({ id: 'c1', name: 'Teszt', objective: 'sales', on: true, adsets: [adset(setOver)], ...over });
const run = (campaigns, days = 14, opts = {}) => simulateDays({ market, workspaceId: 'ws', campaigns, days, ...opts });
const total = (days, key, level = 'campaigns') => days.reduce((s, d) => s + d.rows[level].reduce((t, r) => t + r[key], 0), 0);

/* ---------- formulas ---------- */

test('scarcity: ×1.0 from 50 000 people, ×1.8 at zero, linear between', () => {
  assert.equal(scarcity(50000), 1);
  assert.equal(scarcity(200000), 1);
  assert.equal(scarcity(0), 1.8);
  assert.ok(Math.abs(scarcity(25000) - 1.4) < 1e-9);
});

test('relevance: 1.35 − 0.5·(0.6Q + 0.4F)', () => {
  assert.ok(Math.abs(relevance(1, 1) - 0.85) < 1e-9);
  assert.ok(Math.abs(relevance(0, 0) - 1.35) < 1e-9);
});

test('reach saturates at the audience size; frequency grows', () => {
  assert.ok(reachAfter(1e9, 1000) <= 1000);
  assert.ok(Math.abs(reachAfter(1000, 1e9) - 1000) < 1);
  assert.ok(frequency(5000, 1000) > 4);
});

test('fatigue: none up to frequency 2.5, then e^(−0.35·(f−2.5))', () => {
  assert.equal(fatigue(2.5), 1);
  assert.ok(Math.abs(fatigue(4.5) - Math.exp(-0.7)) < 1e-12);
});

test('noise is log-normal around 1 and reproducible from its seed', () => {
  assert.equal(lognormal('a|b|1|clicks', 0.12), lognormal('a|b|1|clicks', 0.12));
  assert.notEqual(lognormal('a|b|1|clicks', 0.12), lognormal('a|b|2|clicks', 0.12));
  const xs = Array.from({ length: 4000 }, (_, i) => lognormal(`seed${i}`, 0.12));
  const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
  assert.ok(Math.abs(mean - 1) < 0.01, `mean ${mean}`);
});

test('dates and weekdays come from the market start date', () => {
  assert.equal(dateOf(market, 0), '2026-03-09');
  assert.equal(dateOf(market, 6), '2026-03-15');
  assert.equal(weekdayOf(market, '2026-03-14'), market.weekdayConversion[5]); // Saturday
});

test('Hungarian number formatting', () => {
  assert.equal(fmt.int(1234567), '1 234 567');
  assert.equal(fmt.pct(0.0138), '1,38%');
  assert.equal(fmt.ft(0.65), '0,65 Ft');
  assert.equal(fmt.ft(742.4), '742 Ft');
});

/* ---------- audience ---------- */

test('a local bakery: its own city fits far better than the whole country', () => {
  const city = audience(market, { regions: ['Kalászd'] });
  const country = audience(market, {});
  assert.ok(city.F > 0.4 && country.F < 0.15, `${city.F} vs ${country.F}`);
  assert.ok(country.N > city.N * 10);
});

test('interests: OR widens, narrowing (AND) shrinks, relevant interests raise the fit', () => {
  const base = { regions: ['Kalászd'], ages: ['25-34', '35-44'] };
  const one = audience(market, { ...base, interests: ['Kenyér és pékáru'] });
  const two = audience(market, { ...base, interests: ['Kenyér és pékáru', 'Reggeli és brunch'] });
  const narrowed = audience(market, { ...base, interests: ['Kenyér és pékáru', 'Reggeli és brunch'], narrow: ['Kávé'] });
  const offTopic = audience(market, { ...base, interests: ['Futball'] });
  assert.ok(two.N > one.N && narrowed.N < two.N);
  assert.ok(one.F > audience(market, base).F && offTopic.F < one.F);
});

test('Advantage+ audience: wider, fit +0.1 but never above 0.9', () => {
  const t = { regions: ['Kalászd'], ages: ['25-34'], genders: ['f'] };
  const plain = audience(market, t);
  const adv = audience(market, { ...t, advantageAudience: true });
  assert.ok(adv.N > plain.N);
  assert.ok(Math.abs(adv.F - Math.min(0.9, plain.F + 0.1)) < 1e-9);
});

test('lookalike: fit 0.85 at 1%, 0.6 at 10%, size proportional', () => {
  const l1 = audience(market, { regions: ['Kalászd'], lookalike: { percent: 1 } });
  const l10 = audience(market, { regions: ['Kalászd'], lookalike: { percent: 10 } });
  assert.ok(Math.abs(l1.F - 0.85) < 1e-9 && Math.abs(l10.F - 0.6) < 1e-9);
  assert.ok(Math.abs(l10.N / l1.N - 10) < 0.01);
});

/* ---------- placements, budget, A/B ---------- */

test('Advantage+ placements push a vertical video to stories and reels', () => {
  const share = (mix, ps) => mix.filter((m) => ps.includes(m.placement)).reduce((s, m) => s + m.share, 0);
  const vertical = placementMix({ advantage: true }, 'video_vertical', market);
  const landscape = placementMix({ advantage: true }, 'image_landscape', market);
  const vertical_ = ['fb_stories', 'ig_stories', 'fb_reels', 'ig_reels'];
  assert.ok(share(vertical, vertical_) > share(landscape, vertical_) * 2);
  assert.ok(Math.abs(vertical.reduce((s, m) => s + m.share, 0) - 1) < 1e-9);
});

test('manual placement with a misfit format costs 0.15 of Q', () => {
  const mix = placementMix({ advantage: false, list: ['ig_reels', 'fb_feed'] }, 'image_landscape', market);
  assert.equal(mix.find((m) => m.placement === 'ig_reels').qPenalty, MODEL.misfitPenalty);
  assert.equal(mix.find((m) => m.placement === 'fb_feed').qPenalty, 0);
});

test('CPM multiplies its components', () => {
  const c = cpm('fb_feed', { N: 25000, F: 0.5, Q: 0.5, competition: 1, season: 1, learning: 'learning' }, market);
  const expected = 900 * 1.4 * relevance(0.5, 0.5) * 1.25;
  assert.ok(Math.abs(c.value - expected) < 1e-6);
});

test('Advantage+ campaign budget: equal on day one, then towards the cheaper result', () => {
  assert.deepEqual(splitCampaignBudget(6000, ['x', 'y']), { x: 3000, y: 3000 });
  const s = splitCampaignBudget(6000, ['x', 'y'], { x: { spend: 3000, results: 30 }, y: { spend: 3000, results: 10 } });
  assert.ok(Math.abs(s.x - 4500) < 1e-9 && Math.abs(s.y - 1500) < 1e-9);
});

test('lifetime budget spreads what is left over the days left', () => {
  const a = { budget: { type: 'lifetime', amount: 28000 }, end: 13 };
  assert.equal(adsetDailyBudget(a, 0, 0), 2000);
  assert.equal(adsetDailyBudget(a, 7, 21000), 1000);
});

test('the account budget is never exceeded', () => {
  assert.deepEqual(fitToAccount({ a: 3000, b: 1000 }, 2000).planned, { a: 1500, b: 500 });
  const days = run([campaign({}, { budget: { type: 'daily', amount: 9000 } })], 14, { budget: 60000 });
  assert.ok(total(days, 'spend') <= 60000 + 5, `spent ${total(days, 'spend')}`);
});

test('A/B z-test: a big difference is reliable, a tiny one undecided', () => {
  assert.ok(Math.abs(normalCdf(1.96) - 0.975) < 1e-3);
  const big = compare({ name: 'A', successes: 60, trials: 1000 }, { name: 'B', successes: 30, trials: 1000 });
  assert.equal(big.verdict, 'reliable');
  assert.equal(big.winner, 'A');
  const tiny = compare({ name: 'A', successes: 31, trials: 1000 }, { name: 'B', successes: 30, trials: 1000 });
  assert.equal(tiny.verdict, 'undecided');
  assert.equal(tiny.winner, null);
});

test('A/B campaign: the two ad sets get the same spend', () => {
  const c = campaign({ abTest: true, budget: { type: 'daily', amount: 6000 }, adsets: [adset({ id: 'sA' }), adset({ id: 'sB', ads: [{ id: 'b1', on: true, format: 'image_square', q: 0.3 }] })] });
  const d = simulateDay({ market, workspaceId: 'ws', day: 3, campaigns: [c] });
  const [x, y] = d.rows.adsets;
  assert.equal(x.spend, y.spend);
});

/* ---------- stories ---------- */

test('story: same settings, same numbers; another student gets other noise', () => {
  const a = run([campaign()], 5);
  const b = run([campaign()], 5);
  assert.deepEqual(a.map((d) => d.totals), b.map((d) => d.totals));
  const other = simulateDays({ market, workspaceId: 'other-student', campaigns: [campaign()], days: 5 });
  assert.notDeepEqual(a.map((d) => d.totals.clicks), other.map((d) => d.totals.clicks));
});

test('story: a narrow audience makes impressions dearer', () => {
  const broad = run([campaign()], 3);
  const narrow = run([campaign({}, { targeting: { regions: ['Kalászd'], ages: ['25-34'], genders: ['f'], interests: ['Kenyér és pékáru'] } })], 3);
  const cpmOf = (days) => total(days, 'spend') / total(days, 'impressions') * 1000;
  assert.ok(cpmOf(narrow) > cpmOf(broad) * 1.3, `${cpmOf(narrow)} vs ${cpmOf(broad)}`);
});

test('story: frequent edits keep the ad set learning and cost more', () => {
  const traffic = { optimization: 'link_clicks', budget: { type: 'daily', amount: 2500 } };
  const calm = run([campaign({ objective: 'traffic' }, traffic)], 10);
  // Every day the student moves the budget by 30% (a significant edit), so learning keeps restarting.
  const fiddly = run((d) => [campaign({ objective: 'traffic' }, { ...traffic, budget: { type: 'daily', amount: d % 2 ? 3250 : 2500 } })], 10);
  const statusAt = (days, i) => days[i].rows.adsets[0].status;
  assert.equal(statusAt(calm, 9), 'active');
  assert.equal(statusAt(fiddly, 9), 'learning');
  const cpmOf = (days) => total(days, 'spend') / total(days, 'impressions') * 1000;
  assert.ok(cpmOf(fiddly) > cpmOf(calm));
});

test('story: a small audience gets tired of the same ad; a new creative recovers the CTR', () => {
  const small = { targeting: { regions: ['Kalászd'], ages: ['35-44'], genders: ['f'], interests: ['Kenyér és pékáru', 'Reggeli és brunch'] }, budget: { type: 'daily', amount: 6000 } };
  const ctr = (d) => d.rows.ads.reduce((s, r) => s + r.clicks, 0) / Math.max(1, d.rows.ads.reduce((s, r) => s + r.impressions, 0));
  const same = run([campaign({}, small)], 12);
  assert.ok(same[11].rows.adsets[0].frequency > 3);
  assert.ok(ctr(same[11]) < ctr(same[0]) * 0.75, `${ctr(same[11])} vs ${ctr(same[0])}`);
  const swapped = run((d) => [campaign({}, { ...small, ads: [{ id: d < 11 ? 'a1' : 'a9', on: true, format: 'image_square', q: 0.7 }] })], 12);
  assert.ok(ctr(swapped[11]) > ctr(same[11]) * 1.3);
});

test('story: the wrong objective gives the task far fewer results', () => {
  const right = run([campaign()], 14);
  const wrong = run([campaign({ objective: 'awareness' }, { optimization: 'reach' })], 14);
  assert.ok(total(right, 'purchases') > total(wrong, 'purchases') * 1.5, `${total(right, 'purchases')} vs ${total(wrong, 'purchases')}`);
  const row = wrong[13].rows.adsets[0];
  assert.ok(explainAdset(row, { market, campaign: { objective: 'awareness' } }).some((e) => e.key === 'objective'));
});

test('story: a better creative gets cheaper impressions and more clicks', () => {
  const weak = run([campaign({}, { ads: [{ id: 'a1', on: true, format: 'image_square', q: 0.2 }] })], 7);
  const strong = run([campaign({}, { ads: [{ id: 'a1', on: true, format: 'image_square', q: 0.9 }] })], 7);
  assert.ok(total(strong, 'impressions') > total(weak, 'impressions'));
  assert.ok(total(strong, 'clicks') > total(weak, 'clicks') * 1.8);
});

test('story: plausible numbers for a decent local campaign (Hungarian market ranges)', () => {
  const days = run([campaign()], 14);
  const spend = total(days, 'spend'), imps = total(days, 'impressions'), clicks = total(days, 'clicks');
  const cpmFt = spend / imps * 1000, ctr = clicks / imps, cpc = spend / clicks;
  assert.ok(cpmFt > 500 && cpmFt < 1800, `CPM ${cpmFt}`);
  assert.ok(ctr > 0.005 && ctr < 0.025, `CTR ${ctr}`);
  assert.ok(cpc > 40 && cpc < 250, `CPC ${cpc}`);
  assert.ok(total(days, 'purchases') > 5);
});

test('story: the audience cap leaves money unspent and says so', () => {
  const tiny = { targeting: { regions: ['Kalászd'], ages: ['25-34'], genders: ['f'], interests: ['Helyi termékek'], narrow: ['Kávé'] }, budget: { type: 'daily', amount: 20000 } };
  const d = run([campaign({}, tiny)], 1)[0];
  const row = d.rows.adsets[0];
  assert.ok(row.spend < 20000 && row.factors.capped);
  assert.ok(explainAdset(row, { market }).some((e) => e.key === 'capped'));
});

/* ---------- organic ---------- */

test('organic: reels beat images, text is weakest; a fourth post the same day reaches fewer', () => {
  const ctx = { followers: market.organic.followers, activeHours: market.organic.activeHours, seed: 'ws' };
  const r = (type, extra = {}) => postResults({ id: 'p1', surface: 'ig', type, hour: 18, q: 0.6 }, { ...ctx, ...extra }).reach;
  assert.ok(r('reels') > r('image') && r('image') > r('text'));
  assert.ok(r('image', { sameDayIndex: 4 }) < r('image', { sameDayIndex: 1 }) * 0.7);
  const off = postResults({ id: 'p1', surface: 'ig', type: 'image', hour: 3, q: 0.6 }, ctx).reach;
  assert.ok(off < r('image'));
});

/* ---------- breakdowns ---------- */

test('apportion keeps integer totals exact', () => {
  assert.deepEqual(apportion(10, { a: 1, b: 1, c: 1 }), { a: 4, b: 3, c: 3 });
  assert.deepEqual(apportion(0, { a: 1 }), { a: 0 });
});

test('breakdowns sum to the ad set totals and favour the persona', () => {
  const d = simulateDay({ market, workspaceId: 'ws', day: 2, campaigns: [campaign()] });
  const row = d.rows.adsets[0];
  for (const dim of ['placement', 'age', 'gender']) {
    const parts = Object.values(row.breakdown[dim]);
    assert.equal(parts.reduce((s, x) => s + x.impressions, 0), row.impressions, dim);
    assert.equal(parts.reduce((s, x) => s + x.clicks, 0), row.clicks, dim);
  }
  assert.deepEqual(Object.keys(row.breakdown.age), ['25-34', '35-44', '45-54']);
  const g = row.breakdown.gender;
  assert.ok(g.f.clicks / g.f.impressions > g.m.clicks / g.m.impressions); // the persona leans female
});

test('organic day: per-post results, interaction kinds add up, followers grow', () => {
  const posts = [
    { id: 'p1', surface: 'fb', type: 'image', hour: 18, q: 0.6 },
    { id: 'p2', surface: 'ig', type: 'reels', hour: 19, q: 0.6 },
  ];
  const a = organicDay({ market, workspaceId: 'ws', day: 2, posts, followers: market.organic.followers, adFollowers: 10 });
  const b = organicDay({ market, workspaceId: 'ws', day: 2, posts, followers: market.organic.followers, adFollowers: 10 });
  assert.deepEqual(a, b);
  for (const r of a.posts) assert.equal(r.reactions + r.comments + r.shares + r.saves, r.engagements);
  assert.ok(a.followers.fb >= market.organic.followers.fb + 6 && a.followers.ig >= market.organic.followers.ig + 4);
  assert.equal(organicDay({ market, workspaceId: 'ws', day: 2, posts: [], followers: { fb: 10, ig: 5 } }).followers.fb, 10);
});
