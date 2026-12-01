// Eredmények (SPEC 8.3): per task table, read-only view of a workspace with grading, side-by-side comparison,
// projectable ranking. Áttekintés and Beállítások of the teacher page are here too.
import { OBJECTIVES, fmt } from '/engines/sim/index.js';
import { icon } from '../icons.js';
import { esc, toast, openDrawer, dailyChart } from '../ui.js';
import { huDate, show } from '../report.js';
import { DEFAULT_RUBRIC } from './tasks.js';

const METRIC_LABEL = { reach: 'Elérés', clicks: 'Linkkattintás', engagements: 'Interakció', leads: 'Potenciális ügyfél', installs: 'Telepítés', purchases: 'Vásárlás' };
const REQ = {
  minAdsets: (n) => `Legalább ${n} hirdetéssorozat`, minAds: (n) => `Legalább ${n} hirdetés`, abTest: () => 'A/B teszt',
  minPosts: (n) => `Legalább ${n} poszt`, minReplies: (n) => `Legalább ${n} válasz`, debrief: () => 'Kampányértékelés',
};
const REQ_VALUE = { minAdsets: 'adsets', minAds: 'ads', abTest: 'abTests', minPosts: 'posts', minReplies: 'replies', debrief: 'debriefs' };
export const reqCheck = (reqs = [], s = {}) => reqs.map((r) => ({ ...r, label: REQ[r.type]?.(r.n) ?? r.type, value: s[REQ_VALUE[r.type]] ?? 0, met: (s[REQ_VALUE[r.type]] ?? 0) >= (r.n ?? 1) }));

const view = { assignmentId: null, sel: new Set() };

function wsStatus(w, a) {
  if (w.status === 'submitted') return ['chip-ok', 'Beadva'];
  if (w.status === 'reopened') return ['chip-warn', 'Visszanyitva'];
  const d = w.simDay ?? 0;
  if (!d && !w.summary?.campaigns) return ['chip-muted', 'Nem kezdte el'];
  return ['chip-learn', `Folyamatban · ${Math.min(d, a.days)}/${a.days} nap`];
}
const names = (ctx, w) => (w.memberUids ?? []).map((u) => ctx.state.students.find((s) => s.id === u)?.displayName ?? 'Törölt diák').join(', ');
export function gradePercent(grade, rubric) {
  if (!grade?.rubric) return null;
  const total = rubric.reduce((s, r) => s + (r.weight || 0), 0) || 1;
  return Math.round(rubric.reduce((s, r) => s + ((grade.rubric[r.key] ?? 0) / 5) * (r.weight || 0), 0) / total * 100);
}

export function renderResults(el, ctx) {
  const { state } = ctx;
  const tasks = state.assignments.filter((a) => a.status !== 'draft');
  if (!tasks.length) {
    el.innerHTML = `<div class="page-head"><h1>Eredmények</h1></div><section class="card empty"><div class="empty-icon">${icon('award')}</div><h2>Még nincs kiadott feladat</h2><p>A Feladatok menüben hozz létre és adj ki egyet; itt látod majd a diákok eredményeit.</p></section>`;
    return;
  }
  if (!tasks.some((a) => a.id === view.assignmentId)) { view.assignmentId = tasks[tasks.length - 1].id; view.sel.clear(); }
  const a = tasks.find((x) => x.id === view.assignmentId);
  const rows = state.workspaces.filter((w) => w.assignmentId === a.id).map((w) => ({ w, s: w.summary ?? {}, req: reqCheck(a.requirements, w.summary ?? {}) }));
  const metric = METRIC_LABEL[rows.find((r) => r.s.metric)?.s.metric] ?? METRIC_LABEL[{ sales: 'purchases', leads: 'leads', traffic: 'clicks', app: 'installs', awareness: 'reach', engagement: 'engagements' }[a.goal]];
  const rubric = a.rubric ?? DEFAULT_RUBRIC;
  el.innerHTML = `
    <div class="page-head"><h1>Eredmények</h1>
      <label class="sr-only" for="r-task">Feladat</label>
      <select class="select" id="r-task">${tasks.map((t) => `<option value="${t.id}"${t.id === a.id ? ' selected' : ''}>${esc(t.title)}</option>`).join('')}</select>
      <button class="btn btn-secondary" type="button" id="cmp"${view.sel.size >= 2 && view.sel.size <= 3 ? '' : ' disabled'}>Összehasonlítás (${view.sel.size})</button>
      <button class="btn btn-primary" type="button" id="rank">Rangsor kivetítése</button></div>
    <p class="page-lead">${esc(OBJECTIVES[a.goal]?.label ?? '')} · ${fmt.ft(a.budget)} · ${a.days} nap${a.target?.value ? ` · célszám: ${fmt.int(a.target.value)} ${metric.toLowerCase()}` : ''}${a.deadline ? ` · határidő: ${new Date(a.deadline).toLocaleDateString('hu-HU')}` : ''}. Jelölj ki 2–3 sort az összehasonlításhoz.</p>
    <section class="panel table-wrap">${rows.length ? `<table class="data"><thead><tr><th style="width:36px"></th><th>Diák</th><th>Állapot</th><th class="r">Elköltött</th><th class="r">${esc(metric)}</th><th class="r">Eredményenkénti költség</th>${a.goal === 'sales' ? '<th class="r">ROAS</th>' : ''}<th class="r">Hirdetésminőség</th><th>Kötelező elemek</th><th>Beadva</th><th class="r">Értékelés</th></tr></thead><tbody>
      ${rows.map(({ w, s, req }) => { const [chip, label] = wsStatus(w, a); const g = gradePercent(w.grade, rubric); return `<tr>
        <td><input class="check" type="checkbox" data-sel="${w.id}"${view.sel.has(w.id) ? ' checked' : ''} aria-label="Kijelölés"></td>
        <td><div class="cell-name"><button type="button" data-open="${w.id}">${esc(names(ctx, w))}</button></div></td>
        <td><span class="chip ${chip}">${label}</span></td><td class="r num">${show.ft(s.spend ?? 0)}</td>
        <td class="r num">${show.int(s.result ?? 0)}${a.target?.value ? `<span class="sub">${Math.round(((s.result ?? 0) / a.target.value) * 100)}% a célból</span>` : ''}</td>
        <td class="r num">${show.ft(s.cpr ?? null)}</td>${a.goal === 'sales' ? `<td class="r num">${show.dec(s.roas ?? null)}</td>` : ''}
        <td class="r num">${s.avgQ ? `${Math.round(s.avgQ * 100)}%` : '–'}</td>
        <td>${req.length ? `<span class="chip ${req.every((r) => r.met) ? 'chip-ok' : 'chip-warn'}">${req.filter((r) => r.met).length}/${req.length}</span>` : '–'}</td>
        <td>${w.submission?.at ? new Date(w.submission.at.seconds * 1000).toLocaleDateString('hu-HU') : '–'}</td>
        <td class="r num">${g != null ? `${g}%` : w.status === 'submitted' ? '<span class="chip chip-warn">Értékelésre vár</span>' : '–'}</td></tr>`; }).join('')}
    </tbody></table>` : '<div class="empty-row"><b>Senki nem kapta még meg</b>A Feladatok menüben a „Kiadás” gombbal add ki.</div>'}</section>`;

  el.querySelector('#r-task').onchange = (e) => { view.assignmentId = e.target.value; view.sel.clear(); ctx.refresh(); };
  el.querySelectorAll('[data-sel]').forEach((c) => c.addEventListener('change', () => { if (c.checked) view.sel.add(c.dataset.sel); else view.sel.delete(c.dataset.sel); ctx.refresh(); }));
  el.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => openWorkspace(ctx, a, state.workspaces.find((w) => w.id === b.dataset.open))));
  el.querySelector('#cmp').onclick = () => compare(ctx, a, [...view.sel].map((id) => state.workspaces.find((w) => w.id === id)).filter(Boolean));
  el.querySelector('#rank').onclick = () => ranking(ctx, a, rows);
}

/* ---------- read-only workspace view + grading ---------- */
async function openWorkspace(ctx, a, w) {
  document.dispatchEvent(new CustomEvent('sms:seen', { detail: 'results' }));
  const { body } = openDrawer(names(ctx, w));
  body.innerHTML = '<p class="muted">Betöltés…</p>';
  const data = await ctx.store.readWorkspace(w.id);
  const s = w.summary ?? {};
  const rubric = a.rubric ?? DEFAULT_RUBRIC;
  const grade = w.grade ?? { rubric: {}, comment: '' };
  const req = reqCheck(a.requirements, s);
  const STAT = { draft: 'Piszkozat', pending: 'Felülvizsgálat alatt', published: 'Közzétéve', rejected: 'Elutasítva' };
  body.innerHTML = `
    <div class="kpis">
      <div class="kpi"><span>Elköltött</span><b>${show.ft(s.spend ?? 0)}</b></div>
      <div class="kpi"><span>${esc(METRIC_LABEL[s.metric] ?? 'Eredmény')}</span><b>${show.int(s.result ?? 0)}</b></div>
      <div class="kpi"><span>Eredményenkénti költség</span><b>${show.ft(s.cpr ?? null)}</b></div>
      <div class="kpi"><span>Szimulált napok</span><b>${s.days ?? 0}/${a.days}</b></div>
    </div>
    ${data.days.length ? dailyChart({ title: 'Napi költés és eredmény', labels: data.days.map((d) => huDate(d.date)), bars: data.days.map((d) => d.totals?.spend ?? 0), line: data.days.map((d) => d.totals?.[s.metric] ?? null), barLabel: 'Elköltött összeg', lineLabel: METRIC_LABEL[s.metric] ?? 'Eredmény', barFmt: (v) => `${fmt.int(v)} Ft`, lineFmt: (v) => fmt.int(v) }) : ''}
    ${req.length ? `<section class="card brief"><h3 class="section-title">Kötelező elemek</h3><ul class="why">${req.map((r) => `<li class="why-${r.met ? 'good' : 'bad'}"><span>${esc(r.label)}: ${r.value}</span></li>`).join('')}</ul></section>` : ''}
    <section class="card brief"><h3 class="section-title">Kampányok és hirdetések</h3>
      ${data.campaigns.length ? data.campaigns.map((c) => `<div><b>${esc(c.name)}</b> <span class="help">${esc(OBJECTIVES[c.objective]?.label ?? '')} · ${STAT[c.status] ?? c.status}${c.abTest ? ' · A/B teszt' : ''}</span>
        <ul class="why" style="margin-top:6px">${data.adsets.filter((x) => x.campaignId === c.id).map((x) => `<li class="why-info"><span><b>${esc(x.name)}</b> – ${x.budget?.amount ? `${fmt.ft(x.budget.amount)}${x.budget.type === 'lifetime' ? ' összesen' : '/nap'}` : 'kampánykeret'}; ${esc(targetingText(x.targeting))}; ${x.placements?.advantage === false ? 'kézi elhelyezés' : 'Advantage+ elhelyezés'}</span></li>`).join('')}
        ${data.ads.filter((x) => x.campaignId === c.id).map((x) => `<li class="why-${x.status === 'rejected' ? 'bad' : 'info'}"><span>Hirdetés „${esc(x.name)}”: ${STAT[x.status] ?? x.status}${typeof x.q === 'number' ? `, minőség ${Math.round(x.q * 100)}%` : ''}. <i>${esc((x.primaryText ?? '').slice(0, 160))}</i></span></li>`).join('')}</ul></div>`).join('') : '<p class="muted">Még nincs kampány.</p>'}
    </section>
    ${data.debriefs.length ? `<section class="card brief"><h3 class="section-title">MI-kampányértékelés (javaslat az értékeléshez)</h3>${data.debriefs.map((d) => `<p>${esc(d.summary)}</p><ul class="why">${d.improvements.map((x) => `<li class="why-bad"><span>${esc(x.problem)}</span></li>`).join('')}</ul>`).join('')}</section>` : ''}
    <section class="card brief"><h3 class="section-title">Organikus és közösség</h3><p class="help">${s.posts ?? 0} megjelent poszt · ${s.comments ?? 0} hozzászólás, ebből ${s.replies ?? 0} megválaszolva.</p></section>
    ${w.submission ? `<section class="card brief"><h3 class="section-title">Önértékelés</h3><p>${esc(w.submission.text)}</p></section>` : ''}
    <form class="form-card" id="grade" novalidate><h3>Értékelés</h3>
      ${rubric.map((r) => `<div class="field-row" style="align-items:center"><span>${esc(r.label)} <span class="help">(${r.weight}%)</span></span>
        <div class="pills" role="radiogroup" aria-label="${esc(r.label)}">${[0, 1, 2, 3, 4, 5].map((p) => `<label class="pill"><input type="radio" name="g-${r.key}" value="${p}"${(grade.rubric?.[r.key] ?? null) === p ? ' checked' : ''}><span>${p}</span></label>`).join('')}</div></div>`).join('')}
      <label class="field" for="g-comment"><span>Szöveges értékelés (a diák látja)</span><textarea class="input" id="g-comment">${esc(grade.comment ?? '')}</textarea></label>
      <p class="help" id="g-pct">${gradePercent(grade, rubric) != null ? `Jelenleg: ${gradePercent(grade, rubric)}%` : ''}</p>
      <div class="page-head"><button class="btn btn-primary" type="submit">Értékelés mentése</button>
        ${w.status === 'submitted' ? '<button class="btn btn-secondary" type="button" id="reopen">Visszanyitás javításra</button>' : ''}</div>
    </form>`;
  body.querySelector('#grade').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = Object.fromEntries(rubric.map((x) => [x.key, Number(body.querySelector(`input[name="g-${x.key}"]:checked`)?.value ?? 0)]));
    const g = { rubric: r, comment: body.querySelector('#g-comment').value.trim(), at: Date.now() };
    g.percent = gradePercent(g, rubric);
    try { await ctx.store.updateWorkspace(w.id, { grade: g }); toast(`Értékelés mentve: ${g.percent}%.`); body.querySelector('#g-pct').textContent = `Jelenleg: ${g.percent}%`; }
    catch { toast('A mentés nem sikerült.'); }
  });
  body.querySelector('#reopen')?.addEventListener('click', async () => {
    try { await ctx.store.updateWorkspace(w.id, { status: 'reopened' }); toast('Visszanyitva: a diák újra szerkesztheti és beadhatja.'); } catch { toast('Nem sikerült.'); }
  });
}

function targetingText(t = {}) {
  if (t.lookalike) return `hasonmás ${t.lookalike.percent}%`;
  const p = [t.regions?.length ? t.regions.join(', ') : 'egész ország', t.ages?.length ? t.ages.join(', ') : 'minden kor'];
  if (t.genders?.length === 1) p.push(t.genders[0] === 'f' ? 'nők' : 'férfiak');
  if (t.interests?.length) p.push(`érdeklődés: ${t.interests.join(', ')}`);
  if (t.advantageAudience) p.push('Advantage+ közönség');
  return p.join(', ');
}

/* ---------- comparison ---------- */
async function compare(ctx, a, list) {
  const { body } = openDrawer('Összehasonlítás');
  body.innerHTML = '<p class="muted">Betöltés…</p>';
  const all = await Promise.all(list.map((w) => ctx.store.readWorkspace(w.id)));
  const rowsDef = [
    ['Elköltött', (s) => show.ft(s.spend ?? 0)], ['Eredmény', (s) => show.int(s.result ?? 0)], ['Eredményenkénti költség', (s) => show.ft(s.cpr ?? null)],
    ['Megjelenítések', (s) => show.int(s.impressions ?? 0)], ['Kattintások', (s) => show.int(s.clicks ?? 0)], ['CTR', (s) => show.pct(s.impressions ? s.clicks / s.impressions : null)],
    ['ROAS', (s) => show.dec(s.roas ?? null)], ['Hirdetésminőség', (s) => (s.avgQ ? `${Math.round(s.avgQ * 100)}%` : '–')],
    ['Hirdetéssorozatok', (s) => s.adsets ?? 0], ['Posztok', (s) => s.posts ?? 0], ['Válaszok', (s) => `${s.replies ?? 0}/${s.comments ?? 0}`],
  ];
  body.innerHTML = `
    <section class="panel table-wrap"><table class="data"><thead><tr><th></th>${list.map((w) => `<th class="r">${esc(names(ctx, w))}</th>`).join('')}</tr></thead><tbody>
      ${rowsDef.map(([l, f]) => `<tr><td>${l}</td>${list.map((w) => `<td class="r num">${f(w.summary ?? {})}</td>`).join('')}</tr>`).join('')}
      <tr><td>Célzás</td>${all.map((d) => `<td style="white-space:normal">${d.adsets.map((x) => esc(targetingText(x.targeting))).join('<br>') || '–'}</td>`).join('')}</tr>
      <tr><td>Kampánycél</td>${all.map((d) => `<td>${d.campaigns.map((c) => esc(OBJECTIVES[c.objective]?.label ?? '')).join(', ') || '–'}</td>`).join('')}</tr>
    </tbody></table></section>
    ${all.map((d, i) => d.days.length ? dailyChart({ title: names(ctx, list[i]), labels: d.days.map((x) => huDate(x.date)), bars: d.days.map((x) => x.totals?.spend ?? 0), line: d.days.map((x) => x.totals?.[list[i].summary?.metric] ?? null), barLabel: 'Költés', lineLabel: 'Eredmény', barFmt: (v) => `${fmt.int(v)} Ft`, lineFmt: (v) => fmt.int(v) }) : '').join('')}`;
}

/* ---------- ranking (projector) ---------- */
function ranking(ctx, a, rows) {
  let hide = false;
  let by = 'result';
  const ov = document.createElement('div');
  ov.className = 'rank-screen';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  const draw = () => {
    const sorted = rows.filter((r) => (r.s.spend ?? 0) > 0).sort((x, y) => (by === 'result' ? (y.s.result ?? 0) - (x.s.result ?? 0) : (x.s.cpr ?? 9e9) - (y.s.cpr ?? 9e9)));
    ov.innerHTML = `<div class="rank-head"><h2>${esc(a.title)}</h2>
        <div class="seg" role="group" aria-label="Rangsor alapja"><button type="button" data-by="result" aria-pressed="${by === 'result'}">Legtöbb eredmény</button><button type="button" data-by="cpr" aria-pressed="${by === 'cpr'}">Legolcsóbb eredmény</button></div>
        <button class="btn btn-secondary" type="button" id="hide">${hide ? 'Nevek mutatása' : 'Nevek elrejtése'}</button>
        <button class="btn btn-primary" type="button" id="close">${icon('close')}<span>Bezárás</span></button></div>
      <ol class="rank-list">${sorted.map((r, i) => `<li><span class="rank-pos">${i + 1}.</span><span class="rank-name">${hide ? `${i + 1}. csapat` : esc(names(ctx, r.w))}</span>
        <span class="rank-val num">${show.int(r.s.result ?? 0)}<small>eredmény</small></span><span class="rank-val num">${show.ft(r.s.cpr ?? null)}<small>eredményenként</small></span></li>`).join('') || '<li>Még senki nem költött.</li>'}</ol>`;
    ov.querySelector('#close').onclick = () => { ov.remove(); document.removeEventListener('keydown', key); };
    ov.querySelector('#hide').onclick = () => { hide = !hide; draw(); };
    ov.querySelectorAll('[data-by]').forEach((b) => b.addEventListener('click', () => { by = b.dataset.by; draw(); }));
  };
  const key = (e) => { if (e.key === 'Escape') { ov.remove(); document.removeEventListener('keydown', key); } };
  document.addEventListener('keydown', key);
  document.body.appendChild(ov);
  draw();
  ov.requestFullscreen?.().catch(() => {});
}

/* ---------- Áttekintés ---------- */
export function renderOverview(el, ctx) {
  const { state } = ctx;
  const running = state.assignments.filter((a) => a.status === 'published');
  const toGrade = state.workspaces.filter((w) => w.status === 'submitted' && !w.grade);
  const soon = running.filter((a) => a.deadline).sort((x, y) => x.deadline.localeCompare(y.deadline)).slice(0, 5);
  el.innerHTML = `
    <div class="page-head"><h1>Áttekintés</h1></div>
    <div class="kpis">
      <div class="kpi"><span>Osztályok</span><b>${state.classes.filter((c) => !c.archived).length}</b><small>${state.students.length} diák</small></div>
      <div class="kpi"><span>Futó feladatok</span><b>${running.length}</b></div>
      <div class="kpi"><span>Értékelésre vár</span><b>${toGrade.length}</b></div>
      <div class="kpi"><span>Munkaterületek</span><b>${state.workspaces.length}</b></div>
    </div>
    <div class="home-grid">
      <section class="card brief"><h2>Futó feladatok</h2>${running.length ? `<ul class="todo">${running.map((a) => { const ws = state.workspaces.filter((w) => w.assignmentId === a.id); const sub = ws.filter((w) => w.status === 'submitted').length; const avg = ws.length ? Math.round(ws.reduce((s, w) => s + Math.min(w.simDay ?? 0, a.days), 0) / ws.length) : 0;
        return `<li><span><b>${esc(a.title)}</b><span class="sub">${ws.length} munkaterület · átlag ${avg}/${a.days} nap · ${sub} beadva</span></span><a class="btn btn-secondary btn-sm" href="#eredmenyek" data-goto="${a.id}">Eredmények</a></li>`; }).join('')}</ul>` : '<p class="muted">Nincs futó feladat. A Feladatok menüben adhatsz ki egyet.</p>'}</section>
      <section class="card brief"><h2>Közelgő határidők</h2>${soon.length ? `<ul class="todo">${soon.map((a) => `<li><span>${esc(a.title)}</span><span class="num">${new Date(a.deadline).toLocaleDateString('hu-HU')}</span></li>`).join('')}</ul>` : '<p class="muted">Nincs beállított határidő.</p>'}
        ${toGrade.length ? `<h2 style="margin-top:12px">Értékelésre vár</h2><ul class="todo">${toGrade.map((w) => `<li><span>${esc(names(ctx, w))}<span class="sub">${esc(state.assignments.find((a) => a.id === w.assignmentId)?.title ?? '')}</span></span><a class="btn btn-secondary btn-sm" href="#eredmenyek" data-goto="${w.assignmentId}">Megnyitás</a></li>`).join('')}</ul>` : ''}</section>
    </div>`;
  el.querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', () => { view.assignmentId = b.dataset.goto; view.sel.clear(); }));
}

/* ---------- Beállítások ---------- */
export function renderTeacherSettings(el, ctx) {
  const st = ctx.state.settings ?? {};
  el.innerHTML = `
    <div class="page-head"><h1>Beállítások</h1></div>
    <form class="form-card" id="f" novalidate style="max-width:640px"><h3>MI-keret</h3>
      <p class="lead">Ennyi MI-hívás jut egy diákra, illetve egy osztályra naponta (hirdetés- és posztpontozás, hozzászólások, válaszpontozás, kampányértékelés). A keret elfogyása után a szimuláció MI nélkül fut tovább.</p>
      <div class="field-row">
        <label class="field" for="s-stu"><span>Diákonként naponta</span><input class="input num" id="s-stu" type="number" min="0" max="500" value="${st.aiDailyLimit ?? 40}"></label>
        <label class="field" for="s-cls"><span>Osztályonként naponta</span><input class="input num" id="s-cls" type="number" min="0" max="5000" value="${st.aiClassDailyLimit ?? 600}"></label>
      </div>
      <p class="help">A Claude Haiku 5.5 egy hívása átlagosan kb. 0,2–0,5 Ft (a kampányértékelés a drágább).</p>
      <div><button class="btn btn-primary" type="submit">Mentés</button></div>
    </form>`;
  el.querySelector('#f').addEventListener('submit', async (e) => {
    e.preventDefault();
    try { await ctx.store.saveSettings({ aiDailyLimit: Number(el.querySelector('#s-stu').value), aiClassDailyLimit: Number(el.querySelector('#s-cls').value) }); toast('Mentve.'); }
    catch { toast('A mentés nem sikerült.'); }
  });
}
