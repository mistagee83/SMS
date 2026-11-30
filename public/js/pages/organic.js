// Organic views (SPEC 5.): Tartalom (posts list), Tervező (week / month calendar with drag to reschedule,
// best times, content plan list with CSV), Statisztikák (organic reach, interactions, followers, per post).
import { dateOf, fmt } from '/engines/sim/index.js';
import { icon } from '../icons.js';
import { info } from '../glossary-ui.js';
import { esc, toast, confirmDialog, download, dailyChart } from '../ui.js';
import { huDate, show, toCsv } from '../report.js';
import { openComposer, surfaceLabel, typeLabel, surfaceKey, SURFACES, POST_STATUS, hoursText } from './composer.js';

const noWs = (title, ic) => `<div class="page-head"><h1>${title}</h1></div>
  <section class="card empty"><div class="empty-icon">${icon(ic)}</div><h2>Nincs megnyitott feladat</h2>
  <p>Amikor a tanárod kiad egy feladatot, itt tervezheted meg hozzá a posztokat.</p></section>`;
const excerpt = (p) => (p.topic || p.text || (p.kind === 'story' ? 'Történet' : '')).replace(/\s+/g, ' ').slice(0, 80);
const thumb = (p) => (p.media?.[0]?.url ? `<img src="${esc(p.media[0].url)}" alt="" style="width:40px;height:40px;object-fit:cover;border-radius:6px;flex:none">` : `<span class="pv-avatar" style="border-radius:6px;background:var(--sms-app-bg);color:var(--sms-muted)">${icon('file')}</span>`);
const sortPosts = (a, b) => (a.day - b.day) || String(a.time).localeCompare(String(b.time));

/* ---------- Tartalom ---------- */
const contentView = { filter: 'all' };
export function renderContent(el, ctx) {
  const { state, store } = ctx;
  if (!state.ws) { el.innerHTML = noWs('Tartalom', 'file'); return; }
  const market = state.assignment?.market ?? {};
  const can = store.canEdit();
  const simDay = state.ws.simDay ?? 0;
  const tabs = [['all', 'Összes'], ['published', 'Közzétett'], ['scheduled', 'Ütemezett'], ['draft', 'Piszkozat']];
  const posts = state.posts.filter((p) => contentView.filter === 'all' || p.status === contentView.filter).sort(sortPosts);
  ctx.setTotals(null);
  el.innerHTML = `
    <div class="page-head"><h1>Tartalom</h1>
      <button class="btn btn-primary" type="button" id="new-post"${can ? '' : ' disabled'}>${icon('plus')}<span>Poszt létrehozása</span></button></div>
    <section class="panel">
      <div class="level-tabs" role="tablist" aria-label="Szűrés">${tabs.map(([k, l]) => `<button class="level-tab" role="tab" type="button" data-f="${k}" aria-selected="${contentView.filter === k}">${l}<span class="count">${k === 'all' ? state.posts.length : state.posts.filter((p) => p.status === k).length}</span></button>`).join('')}</div>
      <div class="table-wrap">${posts.length ? `<table class="data"><thead><tr>
        <th>Poszt</th><th>Felület</th><th>Időpont</th><th>Állapot</th><th class="r">Minőség${info('creative')}</th>
        <th class="r">Elérés${info('organic-reach')}</th><th class="r">Interakciók${info('engagements')}</th><th class="r">Interakciós arány${info('engagement-rate')}</th><th></th></tr></thead><tbody>
        ${posts.map((p) => { const [chip, label] = POST_STATUS[p.status] ?? POST_STATUS.draft; const o = p.organic; const editable = can && p.status !== 'published';
          return `<tr><td><div style="display:flex;gap:10px;align-items:center">${thumb(p)}<div class="cell-name" style="min-width:180px"><span>${esc(excerpt(p) || 'Szöveg nélkül')}</span><small>${esc(typeLabel(p))}</small></div></div></td>
            <td>${esc(surfaceLabel(p))}</td><td class="num">${huDate(dateOf(market, p.day))} ${esc(p.time ?? '')}</td>
            <td><span class="chip ${chip}">${label}</span></td>
            <td class="r num" title="${esc(p.qDetail ? Object.values(p.qDetail).map((d) => `${d.score}/10 – ${d.reason}`).join(' · ') : '')}">${typeof p.q === 'number' ? `${Math.round(p.q * 100)}%` : p.status === 'scheduled' ? 'Értékelés…' : '–'}</td>
            <td class="r num">${o ? show.int(o.reach) : '–'}</td><td class="r num">${o ? show.int(o.engagements) : '–'}</td>
            <td class="r num">${o?.reach ? show.pct(o.engagements / o.reach) : '–'}</td>
            <td class="r" style="white-space:nowrap">${editable ? `<button class="btn btn-text btn-sm" type="button" data-edit="${p.id}">${icon('edit')}<span>Szerkesztés</span></button>` : ''}
              ${can ? `<button class="btn btn-text btn-sm" type="button" data-del="${p.id}" aria-label="Törlés">${icon('trash')}</button>` : ''}</td></tr>`; }).join('')}
      </tbody></table>` : `<div class="empty-row"><b>${contentView.filter === 'all' ? 'Még nincs posztod' : 'Nincs ilyen poszt'}</b>${contentView.filter === 'all' ? 'A „Poszt létrehozása” gombbal írj egy bejegyzést, történetet vagy Reelst, és ütemezd be.' : ''}</div>`}</div>
    </section>
    ${state.posts.some((p) => p.status === 'scheduled' && p.day < simDay) ? '<p class="alert alert-warn">Van olyan ütemezett posztod, amelynek a napja már lefutott, ezért nem jelent meg. Ütemezd át egy következő napra.</p>' : ''}`;
  el.querySelector('#new-post').addEventListener('click', () => openComposer(ctx));
  el.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { contentView.filter = b.dataset.f; ctx.refresh(); }));
  el.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openComposer(ctx, { id: b.dataset.edit })));
  el.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
    if (!await confirmDialog({ title: 'Poszt törlése', text: 'A törölt poszt nem állítható vissza. Ha már megjelent, az eddigi eredményei a statisztikában maradnak.' })) return;
    try { await store.remove('posts', b.dataset.del); toast('Törölve.'); } catch { toast('A törlés nem sikerült.'); }
  }));
}

/* ---------- Tervező ---------- */
const planView = { mode: 'week', week: null, surface: 'all' };
export function renderPlanner(el, ctx) {
  const { state, store } = ctx;
  if (!state.ws) { el.innerHTML = noWs('Tervező', 'calendar'); return; }
  ctx.setTotals(null);
  const market = state.assignment?.market ?? {};
  const days = state.assignment?.days ?? 14;
  const simDay = Math.min(state.ws.simDay ?? 0, days);
  const can = store.canEdit();
  const active = market.organic?.activeHours ?? [];
  const posts = state.posts.filter((p) => planView.surface === 'all' || (planView.surface === 'fb' ? p.surface === 'fb' : p.surface === 'ig')).sort(sortPosts);
  const date = (i) => dateOf(market, i);
  const dow = (i) => (new Date(`${date(i)}T00:00:00Z`).getUTCDay() + 6) % 7;
  const DOW = ['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V'];
  // Weeks start on Monday; the task's first day may be mid-week.
  const firstMonday = -dow(0);
  const weekCount = Math.ceil((days - firstMonday) / 7);
  if (planView.week == null) planView.week = Math.max(0, Math.min(weekCount - 1, Math.floor((simDay - firstMonday) / 7)));

  const chip = (p) => {
    const good = active.includes(p.hour);
    const movable = can && p.status !== 'published' && p.day >= simDay;
    const [cls, label] = POST_STATUS[p.status] ?? POST_STATUS.draft;
    return `<div class="plan-post${movable ? '' : ' fixed'}" draggable="${movable}" data-post="${p.id}" tabindex="0" title="${esc(surfaceLabel(p))} · ${esc(label)}">
      <span class="plan-time num${good ? ' good' : ''}">${esc(p.time ?? '')}</span>
      <span class="plan-text"><b>${esc(SURFACES[surfaceKey(p)]?.label.replace('Facebook-', 'FB ').replace('Instagram-', 'IG ') ?? '')}</b>${esc(excerpt(p))}</span>
      <span class="chip ${cls}" style="font-size:10.5px;padding:1px 6px">${label}</span></div>`;
  };
  const dayCell = (i, compact) => {
    const inTask = i >= 0 && i < days;
    const dayPosts = inTask ? posts.filter((p) => p.day === i) : [];
    const past = i < simDay;
    return `<div class="plan-day${inTask ? '' : ' out'}${past ? ' past' : ''}${i === simDay ? ' today' : ''}" data-day="${inTask ? i : ''}">
      <div class="plan-day-head"><span>${DOW[dow(i)]} ${huDate(date(i))}</span>
        ${inTask && !past && can ? `<button type="button" class="btn btn-text btn-sm" data-add="${i}" aria-label="Poszt ${huDate(date(i))} napra">${icon('plus')}</button>` : ''}</div>
      ${compact && dayPosts.length > 3 ? dayPosts.slice(0, 3).map(chip).join('') + `<p class="help">+${dayPosts.length - 3} további</p>` : dayPosts.map(chip).join('')}
    </div>`;
  };
  const weekStart = firstMonday + planView.week * 7;
  let body;
  if (planView.mode === 'week') {
    body = `<div class="plan-grid">${Array.from({ length: 7 }, (_, k) => dayCell(weekStart + k, false)).join('')}</div>`;
  } else if (planView.mode === 'month') {
    body = `<div class="plan-grid month">${Array.from({ length: weekCount * 7 }, (_, k) => dayCell(firstMonday + k, true)).join('')}</div>`;
  } else {
    body = `<div class="panel table-wrap">${posts.length ? `<table class="data"><thead><tr><th>Dátum</th><th>Időpont</th><th>Felület</th><th>Formátum</th><th>Téma</th><th>Állapot</th></tr></thead><tbody>
      ${posts.map((p) => `<tr><td>${huDate(date(p.day))}</td><td class="num">${esc(p.time ?? '')}</td><td>${esc(surfaceLabel(p))}</td><td>${esc(typeLabel(p))}</td><td style="white-space:normal">${esc(excerpt(p))}</td><td><span class="chip ${(POST_STATUS[p.status] ?? POST_STATUS.draft)[0]}">${(POST_STATUS[p.status] ?? POST_STATUS.draft)[1]}</span></td></tr>`).join('')}
      </tbody></table>` : '<div class="empty-row"><b>Üres a tartalomterv</b>Hozz létre posztokat, és itt egy listában látod őket.</div>'}</div>`;
  }

  el.innerHTML = `
    <div class="page-head"><h1>Tervező</h1>
      <div class="seg" role="group" aria-label="Nézet">${[['week', 'Hét'], ['month', 'Hónap'], ['list', 'Tartalomterv']].map(([k, l]) => `<button type="button" data-mode="${k}" aria-pressed="${planView.mode === k}">${l}</button>`).join('')}</div>
      <select class="select" id="pl-surface" aria-label="Felület">${[['all', 'Minden felület'], ['fb', 'Facebook'], ['ig', 'Instagram']].map(([k, l]) => `<option value="${k}"${planView.surface === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
      ${planView.mode === 'list' ? `<button class="btn btn-secondary" type="button" id="pl-csv">${icon('download')}<span>Letöltés (CSV)</span></button>` : ''}
      <button class="btn btn-primary" type="button" id="pl-new"${can ? '' : ' disabled'}>${icon('plus')}<span>Poszt létrehozása</span></button></div>
    ${active.length ? `<p class="alert alert-ok">Legjobb időpontok a közönségednek: <b>${hoursText(active)} óra</b>. A zöld időpontú posztok ezek közé esnek.</p>` : ''}
    ${planView.mode === 'week' ? `<div class="page-head"><button class="btn btn-secondary btn-sm" type="button" data-wk="-1"${planView.week > 0 ? '' : ' disabled'}>Előző hét</button>
      <span class="help">${huDate(date(Math.max(0, weekStart)))} – ${huDate(date(Math.min(days - 1, weekStart + 6)))}</span>
      <button class="btn btn-secondary btn-sm" type="button" data-wk="1"${planView.week < weekCount - 1 ? '' : ' disabled'}>Következő hét</button></div>` : ''}
    ${body}
    ${planView.mode !== 'list' && can ? '<p class="help">Az ütemezett posztot áthúzhatod egy másik napra. Lefutott napra nem tehetsz posztot.</p>' : ''}`;

  el.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { planView.mode = b.dataset.mode; ctx.refresh(); }));
  el.querySelector('#pl-surface').onchange = (e) => { planView.surface = e.target.value; ctx.refresh(); };
  el.querySelectorAll('[data-wk]').forEach((b) => b.addEventListener('click', () => { planView.week += Number(b.dataset.wk); ctx.refresh(); }));
  el.querySelector('#pl-new').addEventListener('click', () => openComposer(ctx));
  el.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => openComposer(ctx, { day: Number(b.dataset.add) })));
  el.querySelectorAll('.plan-post').forEach((c) => {
    const open = () => { const p = state.posts.find((x) => x.id === c.dataset.post); if (p && p.status !== 'published' && can) openComposer(ctx, { id: p.id }); };
    c.addEventListener('dblclick', open);
    c.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(); });
    c.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', c.dataset.post); e.dataTransfer.effectAllowed = 'move'; });
  });
  el.querySelectorAll('.plan-day[data-day]:not([data-day=""])').forEach((d) => {
    const day = Number(d.dataset.day);
    if (day < simDay) return;
    d.addEventListener('dragover', (e) => { e.preventDefault(); d.classList.add('drop'); });
    d.addEventListener('dragleave', () => d.classList.remove('drop'));
    d.addEventListener('drop', async (e) => {
      e.preventDefault(); d.classList.remove('drop');
      const id = e.dataTransfer.getData('text/plain');
      const p = state.posts.find((x) => x.id === id);
      if (!p || p.day === day) return;
      try { await store.update('posts', id, { day }); toast(`Átütemezve: ${huDate(date(day))}`); } catch { toast('Az átütemezés nem sikerült.'); }
    });
  });
  el.querySelector('#pl-csv')?.addEventListener('click', () => {
    const rows = [['Dátum', 'Időpont', 'Felület', 'Formátum', 'Téma', 'Szöveg', 'Állapot']];
    for (const p of posts) rows.push([date(p.day), p.time ?? '', surfaceLabel(p), typeLabel(p), p.topic ?? '', p.text ?? '', (POST_STATUS[p.status] ?? POST_STATUS.draft)[1]]);
    download('sms-tartalomterv.csv', toCsv(rows));
  });
}

/* ---------- Statisztikák ---------- */
export function renderInsights(el, ctx) {
  const { state } = ctx;
  if (!state.ws) { el.innerHTML = noWs('Statisztikák', 'chart'); return; }
  const market = state.assignment?.market ?? {};
  const start = market.organic?.followers ?? { fb: 0, ig: 0 };
  const now = state.ws.followers ?? start;
  const days = state.days;
  const all = days.flatMap((d) => (d.organic?.posts ?? []).map((p) => ({ ...p, date: d.date })));
  const reach = all.reduce((s, p) => s + p.reach, 0);
  const eng = all.reduce((s, p) => s + p.engagements, 0);
  const kinds = ['reactions', 'comments', 'shares', 'saves'].map((k) => all.reduce((s, p) => s + (p[k] ?? 0), 0));
  const totalFollowers = (now.fb ?? 0) + (now.ig ?? 0);
  const gained = totalFollowers - (start.fb ?? 0) - (start.ig ?? 0);
  ctx.setTotals({ engagements: eng, reach });
  const byType = {};
  for (const p of all) { const t = (byType[p.type] ??= { n: 0, reach: 0, eng: 0 }); t.n++; t.reach += p.reach; t.eng += p.engagements; }
  const TYPE = { image: 'Kép', carousel: 'Körhinta', text: 'Csak szöveg', story: 'Történet', reels: 'Reels' };
  const postById = new Map(state.posts.map((p) => [p.id, p]));
  const kpi = (label, term, v, sub = '') => `<div class="kpi"><span>${esc(label)}${term ? info(term) : ''}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;

  el.innerHTML = `
    <div class="page-head"><h1>Statisztikák</h1></div>
    <p class="page-lead">Az oldalad organikus (fizetett hirdetés nélküli) eredményei. A posztok eredménye akkor jelenik meg, amikor a szimuláció lefuttatja a napjukat.</p>
    <div class="kpis">
      ${kpi('Organikus elérés', 'organic-reach', show.int(reach), `${all.length} poszt`)}
      ${kpi('Interakciók', 'engagements', show.int(eng), `${fmt.int(kinds[0])} reakció · ${fmt.int(kinds[1])} hozzászólás · ${fmt.int(kinds[2])} megosztás · ${fmt.int(kinds[3])} mentés`)}
      ${kpi('Interakciós arány', 'engagement-rate', reach ? show.pct(eng / reach) : '–')}
      ${kpi('Követők', 'followers', fmt.int(totalFollowers), `FB ${fmt.int(now.fb ?? 0)} · IG ${fmt.int(now.ig ?? 0)} · ${gained >= 0 ? '+' : ''}${fmt.int(gained)} a feladat eleje óta`)}
    </div>
    ${days.length ? dailyChart({
      title: 'Organikus elérés és követők', labels: days.map((d) => huDate(d.date)),
      bars: days.map((d) => d.organic?.totals?.reach ?? 0),
      line: days.map((d) => (d.organic?.followers ? d.organic.followers.fb + d.organic.followers.ig : null)),
      barLabel: 'Organikus elérés', lineLabel: 'Követők', barFmt: (v) => fmt.int(v), lineFmt: (v) => fmt.int(v),
    }) : '<section class="card empty"><div class="empty-icon">' + icon('chart') + '</div><h2>Még nincs adat</h2><p>Ütemezz posztokat a Tervezőben, és léptesd a szimulációt. A posztok napjának lefutása után itt látod az eredményüket.</p></section>'}
    ${Object.keys(byType).length ? `<section><h2 class="section-title">Poszttípusonkénti átlag</h2>
      <div class="panel table-wrap" style="margin-top:10px"><table class="data"><thead><tr><th>Típus</th><th class="r">Posztok</th><th class="r">Átlagos elérés</th><th class="r">Átlagos interakció</th><th class="r">Interakciós arány</th></tr></thead><tbody>
      ${Object.entries(byType).sort((a, b) => b[1].reach / b[1].n - a[1].reach / a[1].n).map(([k, t]) => `<tr><td>${TYPE[k] ?? k}</td><td class="r num">${t.n}</td><td class="r num">${fmt.int(t.reach / t.n)}</td><td class="r num">${fmt.int(t.eng / t.n)}</td><td class="r num">${t.reach ? show.pct(t.eng / t.reach) : '–'}</td></tr>`).join('')}
      </tbody></table></div></section>` : ''}
    ${all.length ? `<section><h2 class="section-title">Posztok</h2>
      <div class="panel table-wrap" style="margin-top:10px"><table class="data"><thead><tr><th>Poszt</th><th>Megjelent</th><th class="r">Elérés</th><th class="r">Reakció</th><th class="r">Hozzászólás</th><th class="r">Megosztás</th><th class="r">Mentés</th><th class="r">Új követő</th></tr></thead><tbody>
      ${all.sort((a, b) => b.reach - a.reach).map((r) => { const p = postById.get(r.id); return `<tr><td><div class="cell-name"><span>${esc(p ? excerpt(p) || 'Szöveg nélkül' : 'Törölt poszt')}</span><small>${esc(p ? surfaceLabel(p) : '')} · ${TYPE[r.type] ?? ''}</small></div></td>
        <td class="num">${huDate(r.date)} ${String(r.hour).padStart(2, '0')}:00</td><td class="r num">${fmt.int(r.reach)}</td><td class="r num">${fmt.int(r.reactions ?? 0)}</td><td class="r num">${fmt.int(r.comments ?? 0)}</td><td class="r num">${fmt.int(r.shares ?? 0)}</td><td class="r num">${fmt.int(r.saves ?? 0)}</td><td class="r num">${fmt.int(r.newFollowers ?? 0)}</td></tr>`; }).join('')}
      </tbody></table></div></section>` : ''}`;
}
