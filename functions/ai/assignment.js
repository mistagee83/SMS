// Task generation (SPEC 7.5): the model fills a schema; this file turns it into a valid market (SPEC 6.2),
// with the national population template, normalised shares and clamped parameters.
const str = { type: 'string' };
const int = { type: 'integer' };
const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const arr = (items) => ({ type: 'array', items });
const AGES = ['18-24', '25-34', '35-44', '45-54', '55-64', '65+'];
const GOALS = ['awareness', 'traffic', 'engagement', 'leads', 'app', 'sales'];

export const ASSIGNMENT_SCHEMA = obj({
  title: str,
  company: obj({ name: str, description: str }),
  brief: str,
  goal: { type: 'string', enum: GOALS },
  product: obj({ price: int, landing_quality: int, offer_strength: int }),
  home_region: str,
  regions: arr(obj({ name: str, share_percent: { type: 'number' }, persona_weight: int })),
  interests: arr(obj({ name: str, share_percent: { type: 'number' }, persona_weight: int })),
  persona_cells: arr(obj({ age: { type: 'string', enum: AGES }, gender: { type: 'string', enum: ['f', 'm'] }, weight: int })),
  active_hours: arr(int),
  followers: obj({ fb: int, ig: int }),
  weekday_conversion_percent: arr(int),
  landing_url: str,
});

/** National adult population of the fictional country (the sample task's template). */
export const POPULATION = [
  ['18-24', 'f', 312000], ['18-24', 'm', 288000], ['25-34', 'f', 572000], ['25-34', 'm', 528000],
  ['35-44', 'f', 650000], ['35-44', 'm', 600000], ['45-54', 'f', 572000], ['45-54', 'm', 528000],
  ['55-64', 'f', 494000], ['55-64', 'm', 456000], ['65+', 'f', 560000], ['65+', 'm', 440000],
].map(([age, gender, size]) => ({ age, gender, size }));

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(x) ? x : lo));
const w10 = (x) => Math.round(clamp(x, 0, 10)) / 10;

/** Model output + teacher input -> assignment draft { title, company, brief, goal, budget, days, market }. */
export function toAssignment(out, input) {
  const regions = (out.regions ?? []).filter((r) => r.name?.trim()).slice(0, 8);
  if (regions.length < 2) throw new Error('regions');
  const rTotal = regions.reduce((s, r) => s + clamp(r.share_percent, 0.1, 100), 0);
  const interests = (out.interests ?? []).filter((i) => i.name?.trim()).slice(0, 16);
  if (interests.length < 6) throw new Error('interests');
  const cells = Object.fromEntries(POPULATION.map((c) => [`${c.age}|${c.gender}`, 0.2]));
  for (const c of out.persona_cells ?? []) if (AGES.includes(c.age) && ['f', 'm'].includes(c.gender)) cells[`${c.age}|${c.gender}`] = w10(c.weight);
  const hours = [...new Set((out.active_hours ?? []).map((h) => Math.round(h)).filter((h) => h >= 0 && h <= 23))].sort((a, b) => a - b);
  const wd = (out.weekday_conversion_percent ?? []).slice(0, 7);
  const days = Math.round(clamp(input.days ?? 14, 3, 30));
  const market = {
    company: out.company.name.trim(),
    brief: out.brief.trim(),
    goal: GOALS.includes(out.goal) ? out.goal : (input.goal ?? 'sales'),
    startDate: input.startDate ?? '2026-03-09',
    budget: Math.round(clamp(input.budget ?? 60000, 5000, 1000000)),
    days,
    competition: 1,
    season: [],
    weekdayConversion: wd.length === 7 ? wd.map((p) => Math.round(clamp(p, 50, 200)) / 100) : [1, 1, 1, 1, 1.1, 1.15, 1.05],
    regions: Object.fromEntries(regions.map((r) => [r.name.trim(), Math.round((clamp(r.share_percent, 0.1, 100) / rTotal) * 1000) / 1000])),
    population: POPULATION,
    interests: Object.fromEntries(interests.map((i) => [i.name.trim(), Math.round(clamp(i.share_percent, 0.5, 40) * 10) / 1000])),
    persona: {
      cells,
      interests: Object.fromEntries(interests.map((i) => [i.name.trim(), w10(i.persona_weight)])),
      regions: Object.fromEntries(regions.map((r) => [r.name.trim(), r.name.trim() === out.home_region?.trim() ? 1 : w10(r.persona_weight)])),
    },
    product: {
      price: Math.round(clamp(out.product?.price, 100, 1000000)),
      landingQuality: w10(out.product?.landing_quality), offerStrength: w10(out.product?.offer_strength),
    },
    organic: {
      followers: { fb: Math.round(clamp(out.followers?.fb, 0, 50000)), ig: Math.round(clamp(out.followers?.ig, 0, 50000)) },
      activeHours: hours.length ? hours : [7, 12, 18, 19, 20],
    },
    landingUrl: out.landing_url?.trim() ?? '',
  };
  return { title: out.title.trim(), company: { name: market.company, description: out.company.description.trim() }, brief: market.brief, goal: market.goal, budget: market.budget, days, market };
}
