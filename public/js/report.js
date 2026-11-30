// Report maths for the views: sums day rows per campaign / ad set / ad over a date range, derives the
// ratios, and gives each item its delivery status (SPEC 4.1 „Teljesítés”).
import { OBJECTIVES, OPTIMIZATIONS, fmt } from '/engines/sim/index.js';

const SUM = ['impressions', 'reach', 'spend', 'clicks', 'engagements', 'leads', 'purchases', 'installs', 'revenue', 'result'];

/** Days in the chosen range: 'all', 'last7' or 'last'. */
export function daysInRange(days, range) {
  if (range === 'last') return days.slice(-1);
  if (range === 'last7') return days.slice(-7);
  return days;
}

/** Sums rows of one level ('campaigns' | 'adsets' | 'ads') by id. Ad rows have no reach: it comes from ad sets. */
export function sumBy(days, level) {
  const out = new Map();
  for (const d of days) {
    for (const r of d.rows?.[level] ?? []) {
      const t = out.get(r.id) ?? Object.fromEntries(SUM.map((k) => [k, 0]));
      for (const k of SUM) t[k] += r[k] ?? 0;
      t.last = r; // the latest row (status, factors)
      out.set(r.id, t);
    }
  }
  return out;
}

/** Totals of the whole account over the range. */
export function accountTotals(days) {
  const t = Object.fromEntries(SUM.map((k) => [k, 0]));
  for (const d of days) for (const r of d.rows?.campaigns ?? []) for (const k of SUM) t[k] += r[k] ?? 0;
  return t;
}

/** Adds the ratios the columns and the glossary need. */
export function withRatios(t) {
  const r = { ...t };
  r.cpm = t.impressions ? (t.spend / t.impressions) * 1000 : null;
  r.ctr = t.impressions ? t.clicks / t.impressions : null;
  r.cpc = t.clicks ? t.spend / t.clicks : null;
  r.cpr = t.result ? t.spend / t.result : null;
  r.frequency = t.reach ? t.impressions / t.reach : null;
  r.roas = t.spend ? t.revenue / t.spend : null;
  r.cvr = t.clicks ? t.purchases / t.clicks : null;
  return r;
}

/** The result event of an ad set (its optimisation, else its campaign's objective). */
export function resultEvent(adset, campaign) {
  return OPTIMIZATIONS[adset?.optimization] ?? OBJECTIVES[campaign?.objective]?.event ?? 'clicks';
}

export const RESULT_LABEL = {
  reach: 'Elérés', clicks: 'Linkkattintás', engagements: 'Interakció', leads: 'Potenciális ügyfél',
  purchases: 'Vásárlás', installs: 'Alkalmazástelepítés',
};

/**
 * Status chip of an item: [chipClass, label].
 * kind: 'campaigns' | 'adsets' | 'ads'; lastRow: the latest day row of the item's ad set (for learning).
 */
export function statusOf(item, { simDay, days, parentOff, lastRow, budgetLeft }) {
  if (item.status === 'pending') return ['chip-learn', 'Felülvizsgálat alatt'];
  if (item.status === 'rejected') return ['chip-bad', 'Elutasítva'];
  if (item.status !== 'published') return ['chip-muted', 'Piszkozat'];
  if (item.on === false || parentOff) return ['chip-muted', 'Kikapcsolva'];
  if (item.review?.status === 'rejected') return ['chip-bad', 'Elutasítva'];
  if (simDay >= days || (item.end != null && simDay > item.end)) return ['chip-muted', 'Befejeződött'];
  if (item.start != null && simDay < item.start) return ['chip-warn', 'Ütemezve'];
  if (budgetLeft != null && budgetLeft <= 0) return ['chip-bad', 'Elfogyott a keret'];
  if (lastRow?.status === 'learning') return ['chip-learn', 'Tanulási szakasz'];
  if (lastRow?.status === 'limited') return ['chip-warn', 'Korlátozott tanulás'];
  if (lastRow) return ['chip-ok', 'Aktív'];
  return ['chip-ok', 'Aktív'];
}

/** Display helpers that print a dash for missing values. */
export const show = {
  int: (x) => (x == null ? '–' : fmt.int(x)),
  ft: (x) => (x == null ? '–' : fmt.ft(x)),
  pct: (x) => (x == null ? '–' : fmt.pct(x)),
  dec: (x, d = 2) => (x == null ? '–' : fmt.dec(x, d)),
};

/** "2026-03-12" -> "márc. 12." */
const MONTHS = ['jan.', 'febr.', 'márc.', 'ápr.', 'máj.', 'jún.', 'júl.', 'aug.', 'szept.', 'okt.', 'nov.', 'dec.'];
export function huDate(iso) {
  if (!iso) return '–';
  const [, m, d] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}.`;
}

/** CSV (semicolon-separated, as Hungarian Excel expects) with a BOM so accents survive. */
export function toCsv(rows) {
  const cell = (v) => {
    const s = v == null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : String(v);
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n');
}
