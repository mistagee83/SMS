// Hirdetéskezelő (SPEC 4.1, 4.5): three levels, selection filters downwards, actions, column sets,
// report drawer with daily chart, „Miért?”, breakdowns and CSV.
import { OBJECTIVES, PLACEMENTS, explainAdset, dateOf, fmt } from '/engines/sim/index.js';
import { icon } from '../icons.js';
import { info, termLink } from '../glossary-ui.js';
import { esc, toast, confirmDialog, openDrawer, download, dailyChart } from '../ui.js';
import {
  daysInRange, sumBy, accountTotals, withRatios, resultEvent, RESULT_LABEL, statusOf, show, huDate, toCsv,
} from '../report.js';

const LEVELS = [
  { id: 'campaigns', label: 'Kampányok', one: 'kampány', term: 'campaign' },
  { id: 'adsets', label: 'Hirdetéssorozatok', one: 'hirdetéssorozat', term: 'adset' },
  { id: 'ads', label: 'Hirdetések', one: 'hirdetés', term: 'ad' },
];
const RANGES = [['all', 'Teljes időszak'], ['last7', 'Utolsó 7 nap'], ['last', 'Utolsó nap']];
const COLSETS = {
  perf: { label: 'Teljesítmény', cols: ['result', 'reach', 'impressions', 'frequency', 'cpr', 'budget', 'spend', 'end', 'ctr', 'cpm'] },
  eng: { label: 'Interakció', cols: ['engagements', 'clicks', 'ctr', 'cpc', 'reach', 'spend'] },
  conv: { label: 'Konverziók', cols: ['purchases', 'cvr', 'cpa', 'revenue', 'roas', 'leads', 'spend'] },
};
const COL = {
  result: { label: 'Eredmények', term: 'results', r: true },
  reach: { label: 'Elérés', term: 'reach', r: true, v: (t) => show.int(t.reach) },
  impressions: { label: 'Megjelenítések', term: 'impressions', r: true, v: (t) => show.int(t.impressions) },
  frequency: { label: 'Gyakoriság', term: 'frequency', r: true, v: (t) => show.dec(t.frequency) },
  cpr: { label: 'Eredményenkénti költség', term: 'cpr', r: true, v: (t) => show.ft(t.cpr) },
  budget: { label: 'Költségkeret', term: 'daily-budget', r: true },
  spend: { label: 'Elköltött összeg', term: 'spend', r: true, v: (t) => show.ft(t.spend) },
  end: { label: 'Befejeződés', r: true },
  ctr: { label: 'CTR (linkkattintási arány)', term: 'ctr', r: true, v: (t) => show.pct(t.ctr) },
  cpm: { label: 'CPM', term: 'cpm', r: true, v: (t) => show.ft(t.cpm) },
  engagements: { label: 'Interakciók', term: 'engagements', r: true, v: (t) => show.int(t.engagements) },
  clicks: { label: 'Linkkattintások', term: 'clicks', r: true, v: (t) => show.int(t.clicks) },
  cpc: { label: 'CPC', term: 'cpc', r: true, v: (t) => show.ft(t.cpc) },
  purchases: { label: 'Vásárlások', term: 'purchases', r: true, v: (t) => show.int(t.purchases) },
  cvr: { label: 'Konverziós arány', term: 'cvr', r: true, v: (t) => show.pct(t.cvr) },
  cpa: { label: 'CPA', term: 'cpa', r: true, v: (t) => show.ft(t.purchases ? t.spend / t.purchases : null) },
  revenue: { label: 'Bevétel', term: 'revenue', r: true, v: (t) => show.ft(t.revenue) },
  roas: { label: 'ROAS', term: 'roas', r: true, v: (t) => show.dec(t.roas) },
  leads: { label: 'Potenciális ügyfelek', term: 'leads', r: true, v: (t) => show.int(t.leads) },
};

// View state survives re-renders (data changes) but not page reloads.
const view = { level: 'campaigns', selected: { campaigns: new Set(), adsets: new Set(), ads: new Set() }, range: 'all', colset: 'perf' };
export const reportRange = () => view.range;

const budgetText = (b) => (!b?.amount ? null : `${fmt.int(b.amount)} Ft${b.type === 'lifetime' ? ' összesen' : '/nap'}`);

/** Links the glossary terms that appear in an explanation sentence. */
const TERM_WORDS = [
  [/\bCPM\b/, 'cpm'], [/[Tt]anulási szakasz/, 'learning'], [/[Kk]orlátozott tanulás/, 'limited-learning'],
  [/gyakoriság/, 'frequency'], [/kattintási arány/, 'ctr'], [/[Aa]dvantage\+ közönség/, 'advantage-audience'],
  [/[Kk]ampánycél/, 'objective'], [/[Kk]özönséged/, 'audience-size'], [/elhelyezésre/, 'placements'], [/hirdetési fiók kerete/, 'daily-budget'],
];
export function linkTerms(text) {
  let html = esc(text);
  for (const [re, id] of TERM_WORDS) {
    const m = html.match(re);
    if (m) html = html.replace(re, termLink(id, m[0]));
  }
  return html;
}

export function render(el, ctx) {
  const { state, store } = ctx;
  if (!state.ws) { el.innerHTML = noWorkspace(); return; }
  const market = state.assignment?.market ?? {};
  const daysTotal = state.assignment?.days ?? 14;
  const simDay = state.ws.simDay ?? 0;
  const rangeDays = daysInRange(state.days, view.range);
  const sums = { campaigns: sumBy(rangeDays, 'campaigns'), adsets: sumBy(rangeDays, 'adsets'), ads: sumBy(rangeDays, 'ads') };
  const lastDay = state.days[state.days.length - 1];
  const lastAdsetRow = (id) => lastDay?.rows?.adsets?.find((r) => r.id === id);
  const camp = (id) => state.campaigns.find((c) => c.id === id);
  const set = (id) => state.adsets.find((s) => s.id === id);
  const account = withRatios(accountTotals(rangeDays));
  ctx.setTotals(account);

  // Filtering downwards by selection.
  const selC = view.selected.campaigns, selS = view.selected.adsets;
  const items = {
    campaigns: state.campaigns,
    adsets: state.adsets.filter((s) => !selC.size || selC.has(s.campaignId)),
    ads: state.ads.filter((a) => (selS.size ? selS.has(a.adsetId) : (!selC.size || selC.has(a.campaignId)))),
  };
  for (const k of Object.keys(view.selected)) for (const id of [...view.selected[k]]) if (!state[k].some((x) => x.id === id)) view.selected[k].delete(id);

  const level = LEVELS.find((l) => l.id === view.level);
  const rows = items[view.level];
  const selected = [...view.selected[view.level]].filter((id) => rows.some((r) => r.id === id));
  const canEdit = store.canEdit();

  // Totals and status per row.
  const rowTotals = (item) => {
    const t = { ...(sums[view.level].get(item.id) ?? {}) };
    if (view.level === 'ads') {
      const s = set(item.adsetId);
      t.result = t[resultEvent(s, camp(item.campaignId))] ?? 0;
    }
    return withRatios(t);
  };
  const statusFor = (item) => {
    const c = view.level === 'campaigns' ? item : camp(item.campaignId);
    const s = view.level === 'ads' ? set(item.adsetId) : view.level === 'adsets' ? item : null;
    const parentOff = (view.level !== 'campaigns' && (c?.on === false || c?.status !== 'published'))
      || (view.level === 'ads' && (s?.on === false || s?.status !== 'published'));
    let lastRow = null;
    if (view.level === 'campaigns') lastRow = state.adsets.filter((x) => x.campaignId === item.id).map((x) => lastAdsetRow(x.id)).find(Boolean);
    else lastRow = lastAdsetRow(view.level === 'adsets' ? item.id : item.adsetId);
    const end = view.level === 'campaigns' ? null : (view.level === 'adsets' ? item.end : s?.end);
    return statusOf({ ...item, end }, { simDay, days: daysTotal, parentOff, lastRow, budgetLeft: state.ws.budgetLeft });
  };
  const resultSub = (item) => {
    if (view.level === 'campaigns') return RESULT_LABEL[OBJECTIVES[item.objective]?.event] ?? '';
    const s = view.level === 'adsets' ? item : set(item.adsetId);
    return RESULT_LABEL[resultEvent(s, camp(s?.campaignId))] ?? '';
  };
  const budgetFor = (item) => {
    if (view.level === 'campaigns') return budgetText(item.budget) ?? 'Hirdetéssorozat';
    if (view.level === 'adsets') return budgetText(camp(item.campaignId)?.budget) ? 'Kampány' : (budgetText(item.budget) ?? '–');
    return 'Hirdetéssorozat';
  };
  const endFor = (item) => {
    const sets = view.level === 'campaigns' ? state.adsets.filter((x) => x.campaignId === item.id) : [view.level === 'adsets' ? item : set(item.adsetId)];
    const ends = sets.map((x) => x?.end).filter((x) => x != null);
    return ends.length ? huDate(dateOf(market, Math.max(...ends))) : 'Folyamatos';
  };
  const subFor = (item) => {
    if (view.level === 'campaigns') {
      const n = state.adsets.filter((x) => x.campaignId === item.id).length;
      return `${OBJECTIVES[item.objective]?.label ?? ''} · ${n} hirdetéssorozat`;
    }
    if (view.level === 'adsets') return camp(item.campaignId)?.name ?? '';
    if (item.status === 'rejected') return `Elutasítva: ${item.review?.reason ?? ''}`;
    return `${set(item.adsetId)?.name ?? ''}${typeof item.q === 'number' && item.status === 'published' ? ` · minőség ${Math.round(item.q * 100)}%` : ''}`;
  };

  const cols = COLSETS[view.colset].cols;
  const cell = (c, item, t) => {
    if (c === 'result') return `${show.int(t.result)}<span class="sub">${esc(resultSub(item))}</span>`;
    if (c === 'budget') return esc(budgetFor(item));
    if (c === 'end') return esc(endFor(item));
    return COL[c].v(t);
  };
  const foot = (c) => {
    if (c === 'result' || c === 'budget' || c === 'end' || c === 'cpr') return '';
    if (c === 'cpa') return show.ft(account.purchases ? account.spend / account.purchases : null);
    return COL[c].v(account);
  };

  const filterNote = (() => {
    if (view.level === 'adsets' && selC.size) return `${selC.size} kiválasztott kampány hirdetéssorozatai`;
    if (view.level === 'ads' && (selS.size || selC.size)) return selS.size ? `${selS.size} kiválasztott hirdetéssorozat hirdetései` : `${selC.size} kiválasztott kampány hirdetései`;
    return '';
  })();

  const kpi = (label, term, value, sub = '') => `<div class="kpi"><span>${esc(label)}${term ? info(term) : ''}</span><b>${value}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const budget = state.assignment?.budget ?? null;
  const spentAll = budget != null && state.ws.budgetLeft != null ? budget - state.ws.budgetLeft : null;

  el.innerHTML = `
    <div class="page-head">
      <h1>Hirdetéskezelő</h1>
      <label class="sr-only" for="am-range">Időszak</label>
      <select class="select" id="am-range">${RANGES.map(([v, l]) => `<option value="${v}"${view.range === v ? ' selected' : ''}>${l}</option>`).join('')}</select>
      <button class="btn btn-primary" type="button" id="am-create"${canEdit ? '' : ' disabled'}>${icon('plus')}<span>Létrehozás</span></button>
    </div>
    <div class="kpis">
      ${kpi('Elköltött összeg', 'spend', show.ft(account.spend), spentAll != null ? `összesen ${fmt.ft(spentAll)} a ${fmt.ft(budget)} keretből` : '')}
      ${kpi('Elérés', 'reach', show.int(account.reach))}
      ${kpi('Linkkattintások', 'clicks', show.int(account.clicks), account.ctr != null ? `CTR ${show.pct(account.ctr)}` : '')}
      ${kpi('CPM', 'cpm', show.ft(account.cpm))}
      ${market.goal === 'sales' ? kpi('ROAS', 'roas', show.dec(account.roas), `bevétel ${show.ft(account.revenue)}`) : kpi('CPC', 'cpc', show.ft(account.cpc))}
    </div>
    <section class="panel">
      <div class="level-tabs" role="tablist" aria-label="Szint">
        ${LEVELS.map((l) => `<button class="level-tab" role="tab" type="button" data-level="${l.id}" aria-selected="${l.id === view.level}">${l.label}<span class="count">${items[l.id].length}</span></button>`).join('')}
      </div>
      <div class="toolbar">
        <button class="btn btn-secondary btn-sm" type="button" data-act="edit"${selected.length === 1 && canEdit ? '' : ' disabled'}>${icon('edit')}<span>Szerkesztés</span></button>
        <button class="btn btn-secondary btn-sm" type="button" data-act="copy"${selected.length && canEdit ? '' : ' disabled'}>${icon('copy')}<span>Másolás</span></button>
        <button class="btn btn-secondary btn-sm" type="button" data-act="delete"${selected.length && canEdit ? '' : ' disabled'}>${icon('trash')}<span>Törlés</span></button>
        <button class="btn btn-text btn-sm" type="button" data-act="breakdown"${selected.length === 1 && view.level !== 'ads' ? '' : ' disabled'}>${icon('split')}<span>Lebontás</span></button>
        <span class="spacer"></span>
        <label class="help" for="am-cols">Oszlopok</label>
        <select class="select" id="am-cols">${Object.entries(COLSETS).map(([k, v]) => `<option value="${k}"${view.colset === k ? ' selected' : ''}>${v.label}</option>`).join('')}</select>
      </div>
      ${filterNote ? `<p class="filter-note">Szűrés: ${esc(filterNote)}. <button type="button" id="am-clear">Szűrés törlése</button></p>` : ''}
      <div class="table-wrap">
        ${rows.length ? `<table class="data">
          <thead><tr>
            <th style="width:36px"><input class="check" type="checkbox" id="am-all" aria-label="Mind kijelölése"${selected.length && selected.length === rows.length ? ' checked' : ''}></th>
            <th style="width:56px">Be/Ki</th>
            <th>${{ campaigns: 'Kampány', adsets: 'Hirdetéssorozat', ads: 'Hirdetés' }[view.level]}</th>
            <th>Teljesítés</th>
            ${cols.map((c) => `<th class="${COL[c].r ? 'r' : ''}">${esc(COL[c].label)}${COL[c].term ? info(COL[c].term) : ''}</th>`).join('')}
          </tr></thead>
          <tbody>
            ${rows.map((item) => {
              const t = rowTotals(item);
              const [chip, label] = statusFor(item);
              const sel = view.selected[view.level].has(item.id);
              return `<tr class="${sel ? 'selected' : ''}" data-id="${item.id}">
                <td><input class="check" type="checkbox" data-sel="${item.id}" aria-label="${esc(item.name)} kijelölése"${sel ? ' checked' : ''}></td>
                <td><label class="switch"><input type="checkbox" data-on="${item.id}" aria-label="${esc(item.name)} be- vagy kikapcsolása"${item.on !== false ? ' checked' : ''}${canEdit ? '' : ' disabled'}><span></span></label></td>
                <td><div class="cell-name"><button type="button" data-open="${item.id}">${esc(item.name || 'Névtelen')}</button><small>${esc(subFor(item))}</small></div></td>
                <td><span class="chip ${chip}">${esc(label)}</span></td>
                ${cols.map((c) => `<td class="${COL[c].r ? 'r num' : ''}">${cell(c, item, t)}</td>`).join('')}
              </tr>`;
            }).join('')}
          </tbody>
          <tfoot><tr><td></td><td></td><td>Összesen${view.level !== 'campaigns' ? ' (fiók)' : ''}</td><td></td>${cols.map((c) => `<td class="r num">${foot(c)}</td>`).join('')}</tr></tfoot>
        </table>` : emptyRows(view.level, canEdit)}
      </div>
    </section>
    ${state.days.length ? '' : `<p class="help">A kampány a „Következő nap” gombbal indul el: a szimuláció mindig egy napot futtat le, és utána láthatod az eredményt.</p>`}`;

  /* ---------- events ---------- */
  el.querySelector('#am-range').onchange = (e) => { view.range = e.target.value; ctx.refresh(); };
  el.querySelector('#am-cols').onchange = (e) => { view.colset = e.target.value; ctx.refresh(); };
  el.querySelector('#am-clear')?.addEventListener('click', () => { view.selected.campaigns.clear(); view.selected.adsets.clear(); ctx.refresh(); });
  el.querySelectorAll('[data-level]').forEach((b) => b.addEventListener('click', () => { view.level = b.dataset.level; ctx.refresh(); }));
  el.querySelector('#am-all')?.addEventListener('change', (e) => {
    const s = view.selected[view.level];
    if (e.target.checked) rows.forEach((r) => s.add(r.id)); else s.clear();
    ctx.refresh();
  });
  el.querySelectorAll('[data-sel]').forEach((c) => c.addEventListener('change', () => {
    const s = view.selected[view.level];
    if (c.checked) s.add(c.dataset.sel); else s.delete(c.dataset.sel);
    ctx.refresh();
  }));
  el.querySelectorAll('[data-on]').forEach((c) => c.addEventListener('change', async () => {
    try { await store.update(view.level, c.dataset.on, { on: c.checked }); toast(c.checked ? 'Bekapcsolva.' : 'Kikapcsolva.'); }
    catch { c.checked = !c.checked; toast('Nem sikerült menteni. Próbáld újra.'); }
  }));
  el.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => openReport(ctx, view.level, b.dataset.open)));

  el.querySelector('#am-create').addEventListener('click', () => {
    const oneC = view.level === 'adsets' && selC.size === 1 ? [...selC][0] : null;
    const oneS = view.level === 'ads' && selS.size === 1 ? [...selS][0] : null;
    if (oneS) ctx.openWizard({ mode: 'new-ad', adsetId: oneS });
    else if (oneC) ctx.openWizard({ mode: 'new-adset', campaignId: oneC });
    else ctx.openWizard({ mode: 'new' });
  });
  el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => action(b.dataset.act, ctx, selected)));
}

function emptyRows(level, canEdit) {
  const text = {
    campaigns: ['Még nincs kampányod', 'A „Létrehozás” gombbal indíts egy kampányt: célt választasz, közönséget szabsz, és megírod a hirdetést.'],
    adsets: ['Nincs hirdetéssorozat', 'Hirdetéssorozat egy kampányon belül készül. Jelölj ki egy kampányt, és a „Létrehozás” gombbal adj hozzá újat.'],
    ads: ['Nincs hirdetés', 'Jelölj ki egy hirdetéssorozatot, és a „Létrehozás” gombbal adj hozzá hirdetést.'],
  }[level];
  return `<div class="empty-row"><b>${text[0]}</b>${canEdit ? text[1] : 'Ez a munkaterület már nem szerkeszthető.'}</div>`;
}

function noWorkspace() {
  return `<div class="page-head"><h1>Hirdetéskezelő</h1></div>
    <section class="card empty"><div class="empty-icon">${icon('megaphone')}</div><h2>Nincs megnyitott feladat</h2>
    <p>A Hirdetéskezelő egy feladathoz tartozik. Amikor a tanárod kiad egy feladatot, itt építheted fel hozzá a kampányt.</p></section>`;
}

/* ---------- actions ---------- */

async function action(act, ctx, ids) {
  const { state, store } = ctx;
  const level = view.level;
  if (act === 'edit') return ctx.openWizard({ mode: 'edit', level, id: ids[0] });
  if (act === 'breakdown') return openReport(ctx, level, ids[0], true);
  if (act === 'copy') {
    try {
      for (const id of ids) await duplicate(store, state, level, id);
      toast(ids.length > 1 ? `${ids.length} elem lemásolva, piszkozatként.` : 'Lemásolva, piszkozatként.');
    } catch { toast('A másolás nem sikerült. Próbáld újra.'); }
    return;
  }
  if (act === 'delete') {
    const one = LEVELS.find((l) => l.id === level).one;
    const ok = await confirmDialog({
      title: ids.length > 1 ? `${ids.length} ${one} törlése` : `A(z) ${one} törlése`,
      text: level === 'ads' ? 'A törölt hirdetés nem állítható vissza. Az eddigi eredményei a jelentésben maradnak.'
        : 'A törlés a benne lévő elemeket is törli, és nem vonható vissza. Az eddigi eredmények a jelentésben maradnak.',
    });
    if (!ok) return;
    try {
      for (const id of ids) await cascadeDelete(store, state, level, id);
      view.selected[level].clear();
      toast('Törölve.');
    } catch { toast('A törlés nem sikerült. Próbáld újra.'); }
  }
}

const strip = ({ id, createdAt, updatedAt, q, qDetail, review, ...rest }) => rest;

async function duplicate(store, state, level, id) {
  if (level === 'ads') {
    const a = state.ads.find((x) => x.id === id);
    return store.add('ads', { ...strip(a), name: `${a.name} – másolat`, status: 'draft', by: store.uid });
  }
  if (level === 'adsets') {
    const s = state.adsets.find((x) => x.id === id);
    const newSet = await store.add('adsets', { ...strip(s), name: `${s.name} – másolat`, status: 'draft' });
    for (const a of state.ads.filter((x) => x.adsetId === id)) await store.add('ads', { ...strip(a), adsetId: newSet, status: 'draft', by: store.uid });
    return newSet;
  }
  const c = state.campaigns.find((x) => x.id === id);
  const newC = await store.add('campaigns', { ...strip(c), name: `${c.name} – másolat`, status: 'draft' });
  for (const s of state.adsets.filter((x) => x.campaignId === id)) {
    const newSet = await store.add('adsets', { ...strip(s), campaignId: newC, status: 'draft' });
    for (const a of state.ads.filter((x) => x.adsetId === s.id)) await store.add('ads', { ...strip(a), campaignId: newC, adsetId: newSet, status: 'draft', by: store.uid });
  }
  return newC;
}

async function cascadeDelete(store, state, level, id) {
  if (level === 'campaigns') {
    for (const a of state.ads.filter((x) => x.campaignId === id)) await store.remove('ads', a.id);
    for (const s of state.adsets.filter((x) => x.campaignId === id)) await store.remove('adsets', s.id);
  }
  if (level === 'adsets') for (const a of state.ads.filter((x) => x.adsetId === id)) await store.remove('ads', a.id);
  await store.remove(level, id);
}

/* ---------- report drawer (SPEC 4.5) ---------- */

function openReport(ctx, level, id, focusBreakdown = false) {
  const { state } = ctx;
  const item = state[level].find((x) => x.id === id);
  if (!item) return;
  const market = state.assignment?.market ?? {};
  const camp = (cid) => state.campaigns.find((c) => c.id === cid);
  const adsetIds = level === 'campaigns' ? state.adsets.filter((s) => s.campaignId === id).map((s) => s.id)
    : level === 'adsets' ? [id] : [item.adsetId];
  let dim = 'age';
  document.dispatchEvent(new CustomEvent('sms:seen', { detail: focusBreakdown ? 'breakdown' : 'report' }));

  const { body } = openDrawer(item.name || 'Jelentés');
  const draw = () => {
    const days = daysInRange(state.days, view.range);
    const rowOf = (d) => {
      if (level === 'ads') {
        const r = d.rows.ads.find((x) => x.id === id);
        if (!r) return null;
        const s = state.adsets.find((x) => x.id === item.adsetId);
        return { ...r, result: r[resultEvent(s, camp(item.campaignId))] ?? 0 };
      }
      return d.rows[level].find((x) => x.id === id) ?? null;
    };
    const daily = days.map((d) => ({ date: d.date, r: rowOf(d) }));
    const sumT = withRatios(daily.reduce((t, { r }) => {
      if (r) for (const k of ['impressions', 'reach', 'spend', 'clicks', 'engagements', 'leads', 'purchases', 'revenue', 'result']) t[k] = (t[k] ?? 0) + (r[k] ?? 0);
      return t;
    }, { impressions: 0, reach: 0, spend: 0, clicks: 0, engagements: 0, leads: 0, purchases: 0, revenue: 0, result: 0 }));
    ctx.setTotals(sumT);

    const lastDay = state.days[state.days.length - 1];
    const whyRows = lastDay ? lastDay.rows.adsets.filter((r) => adsetIds.includes(r.id)) : [];
    const breakdown = mergeBreakdowns(days, adsetIds, dim);
    const kpi = (label, term, v) => `<div class="kpi"><span>${esc(label)}${info(term)}</span><b>${v}</b></div>`;

    body.innerHTML = `
      <div class="kpis">
        ${kpi('Eredmények', 'results', show.int(sumT.result))}
        ${kpi('Eredményenkénti költség', 'cpr', show.ft(sumT.cpr))}
        ${kpi('Elköltött összeg', 'spend', show.ft(sumT.spend))}
        ${kpi('CTR', 'ctr', show.pct(sumT.ctr))}
        ${kpi('CPM', 'cpm', show.ft(sumT.cpm))}
        ${level !== 'ads' ? kpi('Gyakoriság', 'frequency', show.dec(sumT.frequency)) : kpi('CPC', 'cpc', show.ft(sumT.cpc))}
      </div>
      ${daily.length ? dailyChart({
        title: 'Napi bontás', labels: daily.map((d) => huDate(d.date)),
        bars: daily.map((d) => d.r?.spend ?? 0), line: daily.map((d) => (d.r?.result ? d.r.spend / d.r.result : null)),
        barLabel: 'Elköltött összeg', lineLabel: 'Eredményenkénti költség',
        barFmt: (v) => `${fmt.int(v)} Ft`, lineFmt: (v) => `${fmt.int(v)} Ft`,
      }) : '<p class="help">Még nincs adat: léptesd a szimulációt a „Következő nap” gombbal.</p>'}
      ${level === 'ads' ? qualityBlock(item) : ''}
      ${level === 'campaigns' ? debriefBlock(state.debriefs.find((x) => x.id === id), days.length) : ''}
      ${whyRows.length ? `<section><h3 class="section-title">Miért? <span class="help">(${huDate(lastDay.date)})</span></h3>
        ${whyRows.map((r) => `${whyRows.length > 1 ? `<p class="help" style="margin:8px 0 4px">${esc(r.name)}</p>` : ''}
          <ul class="why">${explainAdset(r, { market, campaign: camp(r.campaignId) }).map((e) => `<li class="why-${e.tone}"><span>${linkTerms(e.text)}</span></li>`).join('')}</ul>`).join('')}
      </section>` : ''}
      ${level !== 'ads' && days.length ? `<section id="bd"><div class="page-head"><h3 class="section-title" style="margin-right:auto">Lebontás</h3>
        <div class="seg" role="group" aria-label="Lebontás szempontja">
          ${[['age', 'Kor'], ['gender', 'Nem'], ['placement', 'Elhelyezés']].map(([k, l]) => `<button type="button" data-dim="${k}" aria-pressed="${dim === k}">${l}</button>`).join('')}
        </div></div>
        <div class="panel table-wrap" style="margin-top:10px">${breakdownTable(breakdown, dim)}</div></section>` : ''}
      ${daily.length ? `<section><div class="page-head"><h3 class="section-title" style="margin-right:auto">Napi adatok</h3>
        <button class="btn btn-secondary btn-sm" type="button" id="csv">${icon('download')}<span>Letöltés (CSV)</span></button></div>
        <div class="panel table-wrap" style="margin-top:10px"><table class="data"><thead><tr><th>Nap</th><th class="r">Megjelenítések</th><th class="r">Kattintások</th><th class="r">Eredmények</th><th class="r">Elköltött összeg</th><th class="r">Eredményenkénti költség</th></tr></thead><tbody>
        ${daily.map((d) => `<tr><td>${huDate(d.date)}</td><td class="r num">${show.int(d.r?.impressions)}</td><td class="r num">${show.int(d.r?.clicks)}</td><td class="r num">${show.int(d.r?.result)}</td><td class="r num">${show.ft(d.r?.spend)}</td><td class="r num">${show.ft(d.r?.result ? d.r.spend / d.r.result : null)}</td></tr>`).join('')}
        </tbody></table></div></section>` : ''}`;

    body.querySelector('#debrief-btn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true; btn.querySelector('span').textContent = 'Az értékelés készül…';
      try { await ctx.store.debrief(id); toast('Elkészült a kampányértékelés.'); }
      catch (err) {
        toast({ 'ai-limit': 'Mára elfogyott az MI-keret. Holnap újra kérheted.', 'no-data': 'Előbb futtasd a kampányt legalább egy napig.' }[err.reason] ?? 'Az értékelés most nem sikerült. Próbáld újra később.');
        btn.disabled = false; btn.querySelector('span').textContent = 'Kampányértékelés kérése';
      }
    });
    body.querySelectorAll('[data-dim]').forEach((b) => b.addEventListener('click', () => { document.dispatchEvent(new CustomEvent('sms:seen', { detail: 'breakdown' })); dim = b.dataset.dim; draw(); body.querySelector('#bd')?.scrollIntoView({ block: 'nearest' }); }));
    body.querySelector('#csv')?.addEventListener('click', () => {
      const rows = [['Nap', 'Megjelenítések', 'Elérés', 'Kattintások', 'Interakciók', 'Eredmények', 'Elköltött összeg (Ft)', 'Bevétel (Ft)']];
      for (const d of daily) rows.push([d.date, d.r?.impressions ?? 0, d.r?.reach ?? '', d.r?.clicks ?? 0, d.r?.engagements ?? 0, d.r?.result ?? 0, d.r?.spend ?? 0, d.r?.revenue ?? 0]);
      download(`sms-jelentes-${(item.name || 'kampany').toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.csv`, toCsv(rows));
    });
    if (focusBreakdown) { body.querySelector('#bd')?.scrollIntoView(); focusBreakdown = false; }
  };
  draw();
  const stop = ctx.store.onChange(() => { if (document.body.contains(body)) draw(); else stop(); });
}

const SCORE_LABELS = {
  hook: 'Figyelemfelkeltés', clarity: 'Érthetőség', offer: 'Ajánlat és előny',
  cta_fit: 'Gomb és cél illeszkedése', audience_fit: 'Közönséghez illeszkedés', format_fit: 'Formátum és elhelyezés',
};
const REVIEW_NOTE = { limit: 'Mára elfogyott az MI-keret, ezért a hirdetés átlagos minőséggel fut.', 'no-key': 'Az MI most nem érhető el, a hirdetés átlagos minőséggel fut.', unavailable: 'Az MI most nem érhető el, a hirdetés átlagos minőséggel fut.' };

function qualityBlock(ad) {
  if (ad.status === 'pending') return '<section class="card brief"><h3 class="section-title">Felülvizsgálat alatt</h3><p class="muted">A hirdetést most ellenőrzi és pontozza a rendszer. Pár másodperc.</p></section>';
  const review = ad.review;
  const rejected = ad.status === 'rejected';
  return `<section class="card brief"><h3 class="section-title">Hirdetés minősége${info('creative')}</h3>
    ${rejected ? `<p class="alert alert-bad"><b>Elutasítva.</b> ${esc(review?.reason ?? '')} Javítsd, és küldd be újra a Szerkesztés gombbal.</p>` : ''}
    ${review?.note ? `<p class="alert alert-warn">${esc(REVIEW_NOTE[review.note] ?? 'Ezt a hirdetést most nem tudtuk értékelni, átlagos minőséggel fut.')}</p>` : ''}
    ${typeof ad.q === 'number' ? `<div class="kpi" style="border:0;padding:0"><span>Összesített minőség</span><b>${Math.round(ad.q * 100)}%</b><small>Ez befolyásolja a megjelenítés árát és a kattintásokat.</small></div>` : ''}
    ${ad.qDetail ? `<ul class="why">${Object.entries(SCORE_LABELS).filter(([k]) => ad.qDetail[k]).map(([k, l]) => { const d = ad.qDetail[k]; return `<li class="why-${d.score >= 7 ? 'good' : d.score <= 4 ? 'bad' : 'info'}"><span><b>${l}: ${d.score}/10.</b> ${esc(d.reason)}</span></li>`; }).join('')}</ul>` : ''}
  </section>`;
}

function debriefBlock(d, hasDays) {
  if (!d) {
    return `<section class="card brief"><h3 class="section-title">Kampányértékelés</h3>
      <p class="muted">Az MI a kampány számai és a „Miért?” tényezők alapján értékeli a munkádat: mi ment jól, min javíts, és mit csinálnál másképp.</p>
      <div><button class="btn btn-primary" type="button" id="debrief-btn"${hasDays ? '' : ' disabled'}>${icon('award')}<span>Kampányértékelés kérése</span></button></div>
      ${hasDays ? '' : '<p class="help">Előbb futtasd a kampányt legalább egy napig.</p>'}</section>`;
  }
  return `<section class="card brief"><h3 class="section-title">Kampányértékelés</h3>
    <p>${esc(d.summary)}</p>
    <h4 class="section-title" style="font-size:14px">Ami jól ment</h4>
    <ul class="why">${d.strengths.map((s) => `<li class="why-good"><span>${esc(s.text)}</span></li>`).join('')}</ul>
    <h4 class="section-title" style="font-size:14px">Min javíts</h4>
    <ul class="why">${d.improvements.map((s) => `<li class="why-bad"><span><b>${esc(s.problem)}</b> ${esc(s.step)}</span></li>`).join('')}</ul>
    <p class="alert alert-ok"><b>Ha újrakezdenéd:</b> ${esc(d.restart)}</p>
    <div><button class="btn btn-secondary btn-sm" type="button" id="debrief-btn">${icon('award')}<span>Új értékelés kérése</span></button></div>
  </section>`;
}

const AGE_LABEL = (k) => k;
const DIM_LABEL = { age: 'Korcsoport', gender: 'Nem', placement: 'Elhelyezés' };
const keyLabel = (dim, k) => (dim === 'gender' ? (k === 'f' ? 'Nők' : 'Férfiak') : dim === 'placement' ? (PLACEMENTS[k]?.label ?? k) : AGE_LABEL(k));

function mergeBreakdowns(days, adsetIds, dim) {
  const out = {};
  for (const d of days) for (const r of d.rows.adsets) {
    if (!adsetIds.includes(r.id) || !r.breakdown) continue;
    for (const [k, v] of Object.entries(r.breakdown[dim] ?? {})) {
      const t = (out[k] ??= { impressions: 0, spend: 0, clicks: 0, result: 0 });
      for (const m of Object.keys(t)) t[m] += v[m] ?? 0;
    }
  }
  return out;
}

function breakdownTable(b, dim) {
  const keys = Object.keys(b);
  if (!keys.length) return '<p class="empty-row">Nincs adat ebben az időszakban.</p>';
  return `<table class="data"><thead><tr><th>${DIM_LABEL[dim]}</th><th class="r">Megjelenítések</th><th class="r">Kattintások</th><th class="r">CTR${info('ctr')}</th><th class="r">Eredmények</th><th class="r">Elköltött összeg</th><th class="r">Eredményenkénti költség</th></tr></thead><tbody>
    ${keys.map((k) => { const t = b[k]; return `<tr><td>${esc(keyLabel(dim, k))}</td><td class="r num">${show.int(t.impressions)}</td><td class="r num">${show.int(t.clicks)}</td><td class="r num">${show.pct(t.impressions ? t.clicks / t.impressions : null)}</td><td class="r num">${show.int(t.result)}</td><td class="r num">${show.ft(t.spend)}</td><td class="r num">${show.ft(t.result ? t.spend / t.result : null)}</td></tr>`; }).join('')}
  </tbody></table>`;
}
