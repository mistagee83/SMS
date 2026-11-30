// The facts text the debrief gets (SPEC 7.2): built from the campaign, its ad sets and ads, and the simulated
// days. Pure, so the eval script builds exactly what production sends.
import { explainAdset, fmt } from '../engines/sim/index.js';
import { SCORE_LABELS } from './schemas.js';

/** days: day docs in order; campaign, adsets, ads: stored docs of that campaign; ctx: { assignment, brief, market }. */
export function debriefFacts({ ctx, campaign, campaignId, days, adsets, ads }) {
  const rows = days.flatMap((d) => d.rows.campaigns.filter((r) => r.id === campaignId).map((r) => ({ ...r, date: d.date })));
  const t = rows.reduce((a, r) => { for (const k of ['spend', 'impressions', 'reach', 'clicks', 'purchases', 'leads', 'engagements', 'revenue', 'result']) a[k] = (a[k] ?? 0) + (r[k] ?? 0); return a; }, {});
  const last = days[days.length - 1];
  const sets = last.rows.adsets.filter((r) => r.campaignId === campaignId);
  return {
    rows,
    text: [
      `Task: ${ctx.assignment.title ?? ''}. ${ctx.brief} Task goal: ${ctx.market.goal}. Budget of the task: ${fmt.int(ctx.assignment.budget ?? 0)} Ft over ${ctx.assignment.days} days.`,
      `Campaign "${campaign.name}", objective ${campaign.objective}${campaign.budget?.amount ? `, Advantage+ campaign budget ${fmt.int(campaign.budget.amount)} Ft/day` : ''}${campaign.abTest ? ', A/B test' : ''}.`,
      `Totals over ${rows.length} days: spend ${fmt.int(t.spend)} Ft, impressions ${fmt.int(t.impressions)}, reach ${fmt.int(t.reach)}, link clicks ${fmt.int(t.clicks)}, purchases ${fmt.int(t.purchases)}, leads ${fmt.int(t.leads)}, interactions ${fmt.int(t.engagements)}, revenue ${fmt.int(t.revenue)} Ft, results ${fmt.int(t.result)}.`,
      `Derived: CPM ${t.impressions ? fmt.int(t.spend / t.impressions * 1000) : '-'} Ft, CTR ${t.impressions ? fmt.pct(t.clicks / t.impressions) : '-'}, CPC ${t.clicks ? fmt.int(t.spend / t.clicks) : '-'} Ft, cost per result ${t.result ? fmt.int(t.spend / t.result) : '-'} Ft, ROAS ${t.spend ? fmt.dec(t.revenue / t.spend, 2) : '-'}.`,
      ...adsets.map((s) => `Ad set "${s.name}": budget ${s.budget?.amount ? `${fmt.int(s.budget.amount)} Ft (${s.budget.type})` : 'campaign'}, targeting ${JSON.stringify(s.targeting)}, placements ${s.placements?.advantage === false ? (s.placements.list ?? []).join(', ') : 'Advantage+'}, optimisation ${s.optimization ?? 'default'}.`),
      ...sets.map((r) => `Latest day (${last.date}) for "${r.name}": audience size ${fmt.int(r.factors.N)}, fit ${fmt.pct(r.factors.F, 0)}, average creative quality ${fmt.pct(r.factors.Qavg, 0)}, learning status ${r.status}, frequency ${fmt.dec(r.frequency)}, CPM ${fmt.int(r.factors.cpm)} Ft. Simulator explanations: ${explainAdset(r, { market: ctx.market, campaign }).map((e) => e.text).join(' ')}`),
      ...ads.map((a) => `Ad "${a.name}": quality ${a.q != null ? fmt.pct(a.q, 0) : 'not evaluated'}${a.qDetail ? ` (${Object.entries(a.qDetail).map(([k, v]) => `${SCORE_LABELS[k] ?? k} ${v.score}/10`).join(', ')})` : ''}, review ${a.review?.status ?? '-'}.`),
      `Daily cost per result: ${rows.map((r) => `${r.date} ${r.result ? fmt.int(r.spend / r.result) : '-'} Ft`).join('; ')}.`,
    ].join('\n'),
  };
}
