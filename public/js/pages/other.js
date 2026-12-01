// Kezdőlap, Közönségek, Beállítások and Fogalomtár (SPEC 3., 4.3, 4.6).
import { audience, AGE_BANDS, OBJECTIVES, fmt } from '/engines/sim/index.js';
import { icon } from '../icons.js';
import { info } from '../glossary-ui.js';
import { GROUPS, TERMS } from '../glossary.js';
import { esc, toast, confirmDialog } from '../ui.js';
import { accountTotals, withRatios, huDate, show } from '../report.js';
import { uploadImage } from '../media.js';

const noWs = (title, ic) => `<div class="page-head"><h1>${title}</h1></div>
  <section class="card empty"><div class="empty-icon">${icon(ic)}</div><h2>Nincs megnyitott feladat</h2>
  <p>Amikor a tanárod kiad egy feladatot, itt dolgozhatsz rajta.</p></section>`;

/* ---------- Kezdőlap ---------- */
export function renderHome(el, ctx) {
  const { state } = ctx;
  if (!state.ws) { el.innerHTML = noWs('Kezdőlap', 'home'); return; }
  const a = state.assignment ?? {};
  const t = withRatios(accountTotals(state.days));
  ctx.setTotals(t);
  const days = a.days ?? 14;
  const simDay = state.ws.simDay ?? 0;
  const published = state.campaigns.filter((c) => c.status === 'published');
  const todo = [];
  // In an intro mission the step panel is the to-do list (SPEC 8.4).
  if (state.ws.tutorial) todo.push(['A küldetés lépéseit a jobb oldali panel mutatja. A „Mutasd” gomb megmutatja, hová kattints.', 'feladatok', 'Küldetések']);
  else {
    if (!state.ws.page?.bio) todo.push(['Állítsd be az oldaladat: bemutatkozás, profilkép, borítókép.', 'beallitasok', 'Beállítások']);
    if (!state.campaigns.length) todo.push(['Hozd létre az első kampányt.', 'hirdeteskezelo', 'Hirdetéskezelő']);
    else if (!published.length) todo.push(['A kampányod még piszkozat. Tedd közzé, hogy fusson.', 'hirdeteskezelo', 'Hirdetéskezelő']);
    if (published.length && simDay < days) todo.push([`Léptesd a szimulációt: még ${days - simDay} nap van hátra.`, null, null]);
    if (simDay >= days) todo.push(['A feladat ideje lejárt. Nézd meg a jelentést és a „Miért?” magyarázatokat.', 'hirdeteskezelo', 'Jelentés']);
  }
  const goal = OBJECTIVES[a.goal]?.label;

  el.innerHTML = `
    <div class="page-head"><h1>Kezdőlap</h1></div>
    <div class="kpis">
      <div class="kpi"><span>Szimulált nap</span><b>${Math.min(simDay + 1, days)}/${days}</b><small>${huDate(state.ws.simDate)}</small></div>
      <div class="kpi"><span>Elköltött összeg${info('spend')}</span><b>${show.ft(t.spend)}</b><small>${a.budget != null ? `${fmt.ft(state.ws.budgetLeft ?? a.budget)} maradt` : ''}</small></div>
      <div class="kpi"><span>Aktív kampányok${info('campaign')}</span><b>${published.filter((c) => c.on !== false).length}</b><small>${state.campaigns.length} összesen</small></div>
      <div class="kpi"><span>Elérés${info('reach')}</span><b>${show.int(t.reach)}</b></div>
    </div>
    <div class="home-grid">
      <section class="card brief"><h2>${esc(a.title ?? 'Feladat')}</h2>
        <p class="muted">${esc(a.company?.name ?? '')}${goal ? ` · Cél: ${esc(goal)}` : ''}${a.budget != null ? ` · Keret: ${fmt.ft(a.budget)}` : ''} · ${days} nap</p>
        <p>${esc(a.brief ?? '')}</p></section>
      <section class="card brief"><h2>Teendők</h2>
        ${todo.length ? `<ul class="todo">${todo.map(([txt, to, lbl]) => `<li><span>${esc(txt)}</span>${to ? `<a class="btn btn-secondary btn-sm" href="#${to}">${esc(lbl)}</a>` : ''}</li>`).join('')}</ul>` : '<p class="muted">Most nincs teendő.</p>'}
      </section>
    </div>`;
}

/* ---------- Közönségek ---------- */
export function renderAudiences(el, ctx) {
  const { state, store } = ctx;
  if (!state.ws) { el.innerHTML = noWs('Közönségek', 'users'); return; }
  const market = state.assignment?.market ?? {};
  const desc = (tg) => {
    if (tg.lookalike) return `Hasonmás közönség, ${tg.lookalike.percent}%${tg.regions?.length ? ` · ${tg.regions.join(', ')}` : ''}`;
    const parts = [tg.regions?.length ? tg.regions.join(', ') : 'Egész ország',
      tg.ages?.length ? tg.ages.map((x) => x.replace('-', '–')).join(', ') : 'minden kor',
      tg.genders?.length === 1 ? (tg.genders[0] === 'f' ? 'nők' : 'férfiak') : 'mindenki'];
    if (tg.interests?.length) parts.push(`érdeklődés: ${tg.interests.join(', ')}`);
    if (tg.narrow?.length) parts.push(`szűkítés: ${tg.narrow.join(', ')}`);
    if (tg.advantageAudience) parts.push('Advantage+');
    return parts.join(' · ');
  };
  el.innerHTML = `
    <div class="page-head"><h1>Közönségek${info('saved-audience')}</h1></div>
    <p class="page-lead">Mentett közönséget a kampányépítőben, a közönség beállításánál hozhatsz létre („Közönség mentése”), és ott töltheted be egy új hirdetéssorozatba.</p>
    <section class="panel table-wrap">
      ${state.audiences.length ? `<table class="data"><thead><tr><th>Név</th><th>Célzás</th><th class="r">Becsült méret${info('audience-size')}</th><th></th></tr></thead><tbody>
        ${state.audiences.map((a) => `<tr><td><b>${esc(a.name)}</b></td><td style="white-space:normal">${esc(desc(a.targeting ?? {}))}</td>
          <td class="r num">${fmt.int(audience(market, a.targeting ?? {}).N)} fő</td>
          <td class="r"><button class="btn btn-text btn-sm" type="button" data-del="${a.id}"${store.canEdit() ? '' : ' disabled'}>${icon('trash')}<span>Törlés</span></button></td></tr>`).join('')}
      </tbody></table>` : '<div class="empty-row"><b>Még nincs mentett közönséged</b>A kampányépítőben, a hirdetéssorozat közönségénél mentheted el.</div>'}
    </section>`;
  el.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
    if (!await confirmDialog({ title: 'Közönség törlése', text: 'A meglévő hirdetéssorozatok célzása nem változik, csak a mentett közönség tűnik el.' })) return;
    try { await store.remove('audiences', b.dataset.del); toast('Törölve.'); } catch { toast('A törlés nem sikerült.'); }
  }));
}

/* ---------- Beállítások ---------- */
export function renderSettings(el, ctx) {
  const { state, store } = ctx;
  if (!state.ws) { el.innerHTML = noWs('Beállítások', 'settings'); return; }
  const p = { name: '', category: '', bio: '', profile: null, cover: null, ...(state.ws.page ?? {}) };
  const a = state.assignment ?? {};
  const can = store.canEdit();
  el.innerHTML = `
    <div class="page-head"><h1>Beállítások</h1></div>
    <div class="home-grid">
      <form class="form-card" id="page-form" novalidate>
        <h3>Az oldalad</h3>
        <p class="lead">Ez jelenik meg a hirdetéseid és posztjaid fölött.</p>
        <label class="field" for="p-name"><span>Oldal neve</span><input class="input" id="p-name" value="${esc(p.name)}" maxlength="60"${can ? '' : ' disabled'}></label>
        <label class="field" for="p-cat"><span>Kategória</span><input class="input" id="p-cat" value="${esc(p.category)}" maxlength="40" placeholder="pl. Pékség"${can ? '' : ' disabled'}></label>
        <label class="field" for="p-bio"><span>Bemutatkozás</span><textarea class="input" id="p-bio" maxlength="255" placeholder="Egy-két mondat: kik vagytok, mit kínáltok, hol találnak meg."${can ? '' : ' disabled'}>${esc(p.bio)}</textarea></label>
        <div class="field"><span>Profilkép</span><div class="upload">${p.profile?.url ? `<img src="${esc(p.profile.url)}" alt="">` : ''}
          <label class="btn btn-secondary" for="p-prof">${icon('photo')}<span>${p.profile ? 'Csere' : 'Feltöltés'}</span></label>
          <input id="p-prof" type="file" accept="image/jpeg,image/png,image/webp" class="sr-only"${can ? '' : ' disabled'}></div></div>
        <div class="field"><span>Borítókép</span><div class="upload">${p.cover?.url ? `<img src="${esc(p.cover.url)}" alt="" style="width:120px">` : ''}
          <label class="btn btn-secondary" for="p-cover">${icon('photo')}<span>${p.cover ? 'Csere' : 'Feltöltés'}</span></label>
          <input id="p-cover" type="file" accept="image/jpeg,image/png,image/webp" class="sr-only"${can ? '' : ' disabled'}></div></div>
        <p class="help" id="p-msg" role="status"></p>
        <div><button class="btn btn-primary" type="submit"${can ? '' : ' disabled'}>Mentés</button></div>
      </form>
      <div style="display:flex;flex-direction:column;gap:16px">
        <section class="card page-card">
          <div class="cover">${p.cover?.url ? `<img src="${esc(p.cover.url)}" alt="">` : 'Borítókép helye'}</div>
          <div class="pv-head"><span class="pv-avatar">${p.profile?.url ? `<img src="${esc(p.profile.url)}" alt="">` : esc((p.name || 'SMS').slice(0, 2).toUpperCase())}</span>
            <div><b>${esc(p.name || 'Az oldalad')}</b><small>${esc(p.category || 'Kategória')}</small></div></div>
          <p class="pv-text">${esc(p.bio || 'Bemutatkozás')}</p>
        </section>
        <section class="card brief"><h2>Hirdetési fiók</h2>
          <dl class="est"><dt>Pénznem</dt><dd>Ft</dd>
          <dt>Keret a feladatra</dt><dd>${a.budget != null ? fmt.ft(a.budget) : '–'}</dd>
          <dt>Elköltve</dt><dd>${a.budget != null && state.ws.budgetLeft != null ? fmt.ft(a.budget - state.ws.budgetLeft) : '–'}</dd>
          <dt>Maradt</dt><dd>${state.ws.budgetLeft != null ? fmt.ft(state.ws.budgetLeft) : '–'}</dd></dl></section>
      </div>
    </div>`;
  const msg = el.querySelector('#p-msg');
  const upload = async (input, key) => {
    if (!input.files?.[0]) return;
    msg.textContent = 'Feltöltés…';
    try { p[key] = await uploadImage(state.ws.id, input.files[0]); await store.updatePage(p); msg.textContent = 'Kép feltöltve.'; }
    catch { msg.textContent = 'A feltöltés nem sikerült. Csak JPG, PNG vagy WebP kép tölthető fel.'; }
  };
  el.querySelector('#p-prof').addEventListener('change', (e) => upload(e.target, 'profile'));
  el.querySelector('#p-cover').addEventListener('change', (e) => upload(e.target, 'cover'));
  el.querySelector('#page-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const next = { ...p, name: el.querySelector('#p-name').value.trim(), category: el.querySelector('#p-cat').value.trim(), bio: el.querySelector('#p-bio').value.trim() };
    try { await store.updatePage(next); toast('Mentve.'); } catch { toast('A mentés nem sikerült.'); }
  });
}

/* ---------- Fogalomtár ---------- */
let glossaryQuery = '';
export function renderGlossary(el, ctx) {
  ctx.setTotals(withRatios(accountTotals(ctx.state.days)));
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const draw = () => {
    const q = norm(glossaryQuery.trim());
    const hit = (t) => !q || norm(`${t.term} ${t.short ?? ''} ${t.def}`).includes(q);
    const list = el.querySelector('#gl-list');
    const groups = GROUPS.map((g) => [g, TERMS.filter((t) => t.group === g && hit(t))]).filter(([, ts]) => ts.length);
    list.innerHTML = groups.length ? groups.map(([g, ts]) => `<section class="gl-group"><h2>${esc(g)}</h2><div class="gl-list">
      ${ts.map((t) => `<article class="gl-item" id="t-${t.id}"><h3>${esc(t.term)}${t.short ? ` <span>– ${esc(t.short)}</span>` : ''}</h3>
        <p>${esc(t.def)}</p>${t.formula ? `<p class="f">Számítás: ${esc(t.formula)}</p>` : ''}
        ${t.range ? `<p class="help">${esc(t.range)}</p>` : ''}${t.example ? `<p class="ex">${esc(t.example)}</p>` : ''}</article>`).join('')}
      </div></section>`).join('') : `<div class="card empty-row"><b>Nincs találat</b>Próbálj rövidebb szót, például „költség”.</div>`;
  };
  el.innerHTML = `<div class="page-head"><h1>Fogalomtár</h1>
      <label class="sr-only" for="gl-q">Keresés a fogalmak között</label>
      <input class="input" id="gl-q" type="search" placeholder="Keresés: CPM, megtérülés, közönség…" style="max-width:320px" value="${esc(glossaryQuery)}"></div>
    <p class="page-lead">A táblázatokban és a kampányépítőben a ⓘ jelre kattintva ugyanezt a magyarázatot látod, a saját számaiddal.</p>
    <div id="gl-list" style="display:flex;flex-direction:column;gap:20px"></div>`;
  el.querySelector('#gl-q').addEventListener('input', (e) => { glossaryQuery = e.target.value; draw(); });
  draw();
}
