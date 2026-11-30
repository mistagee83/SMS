// Pure helpers for the teacher side (SPEC 8.): usernames from a class list, requirement checks, the workspace
// summary that advanceDay keeps up to date. Tests import this file.
import { normalizeUsername } from './auth-core.js';

/** "11.B" -> "11b"; class codes are short lowercase ASCII. */
export function classCode(raw) {
  const c = String(raw ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '');
  return c.slice(0, 10) || null;
}

/** Nickname part of a username from a display name: the first name, ASCII, max 16 chars. */
export function nickOf(name) {
  const parts = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  // Hungarian order is "Family Given"; take the given name (second word) when there are two or more.
  const given = parts.length >= 2 ? parts[1] : parts[0] ?? 'diak';
  return given.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '').slice(0, 16) || 'diak';
}

/** Unique usernames "<code>-<nick>", "<code>-<nick>2", … against the taken set (which it updates). */
export function makeUsernames(code, names, taken = new Set()) {
  return names.map((n) => {
    const base = `${code}-${nickOf(n)}`;
    let u = base, i = 2;
    while (taken.has(u)) u = `${base}${i++}`;
    taken.add(u);
    if (!normalizeUsername(u)) throw new Error(`bad username ${u}`);
    return u;
  });
}

/** Lines of a pasted class list -> clean names (empty lines, numbering and duplicates spaces removed). */
export function parseNames(text) {
  return String(text ?? '').split(/\r?\n/).map((l) => l.replace(/^\s*\d+[.)]\s*/, '').replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 60);
}

/** Requirement types the teacher can set (SPEC 8.2 „kötelező elemek”). */
export const REQUIREMENTS = {
  minAdsets: { label: (n) => `Legalább ${n} közzétett hirdetéssorozat`, check: (s, n) => s.adsets >= n, value: (s) => s.adsets },
  abTest: { label: () => 'A/B teszt kampány', check: (s) => s.abTests >= 1, value: (s) => s.abTests },
  minAds: { label: (n) => `Legalább ${n} közzétett hirdetés`, check: (s, n) => s.ads >= n, value: (s) => s.ads },
  minPosts: { label: (n) => `Legalább ${n} megjelent poszt`, check: (s, n) => s.posts >= n, value: (s) => s.posts },
  minReplies: { label: (n) => `Legalább ${n} megválaszolt hozzászólás`, check: (s, n) => s.replies >= n, value: (s) => s.replies },
  debrief: { label: () => 'Kampányértékelés kérése', check: (s) => s.debriefs >= 1, value: (s) => s.debriefs },
};

/** [{ type, n?, label, met, value }] for a workspace summary. */
export function checkRequirements(requirements = [], summary = {}) {
  return requirements.filter((r) => REQUIREMENTS[r.type]).map((r) => {
    const def = REQUIREMENTS[r.type];
    return { ...r, label: def.label(r.n), met: def.check(summary, r.n ?? 1), value: def.value(summary) };
  });
}

/** The task's key metric per goal (matches the engine's TASK_METRIC). */
export const GOAL_METRIC = { awareness: 'reach', traffic: 'clicks', engagement: 'engagements', leads: 'leads', app: 'installs', sales: 'purchases' };

/** Workspace summary from the day docs and the stored items (written by advanceDay, read by the teacher). */
export function summarize({ days, campaigns, adsets, ads, posts, inbox, debriefs, goal }) {
  const t = { spend: 0, impressions: 0, reach: 0, clicks: 0, engagements: 0, leads: 0, purchases: 0, installs: 0, revenue: 0 };
  for (const d of days) for (const k of Object.keys(t)) t[k] += d.totals?.[k] ?? 0;
  const metric = GOAL_METRIC[goal] ?? 'clicks';
  const result = t[metric] ?? 0;
  const pub = (x) => x.status === 'published';
  return {
    ...t, days: days.length, metric, result,
    cpr: result ? Math.round(t.spend / result) : null,
    roas: t.spend ? Math.round((t.revenue / t.spend) * 100) / 100 : null,
    campaigns: campaigns.filter(pub).length,
    adsets: adsets.filter(pub).length,
    ads: ads.filter(pub).length,
    abTests: campaigns.filter((c) => pub(c) && c.abTest).length,
    posts: posts.filter(pub).length,
    replies: inbox.filter((m) => m.reply).length,
    comments: inbox.length,
    debriefs: debriefs.length,
    avgQ: ads.filter((a) => pub(a) && typeof a.q === 'number').reduce((s, a, _, arr) => s + a.q / arr.length, 0) || null,
  };
}
