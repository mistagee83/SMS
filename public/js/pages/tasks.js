// Feladatok for the student (SPEC 9.): the given tasks, opening one, submitting with a self-assessment,
// and the teacher's grade.
import { doc, getDoc } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
import { OBJECTIVES, fmt } from '/engines/sim/index.js';
import { db, call } from '../firebase.js';
import { icon } from '../icons.js';
import { esc, toast } from '../ui.js';

const cache = new Map();
async function assignmentOf(id) {
  if (!cache.has(id)) cache.set(id, getDoc(doc(db, 'assignments', id)).then((d) => d.data() ?? null).catch(() => null));
  return cache.get(id);
}
const REQ = {
  minAdsets: ['adsets', (n) => `Legalább ${n} közzétett hirdetéssorozat`], minAds: ['ads', (n) => `Legalább ${n} közzétett hirdetés`],
  abTest: ['abTests', () => 'A/B teszt kampány'], minPosts: ['posts', (n) => `Legalább ${n} megjelent poszt`],
  minReplies: ['replies', (n) => `Legalább ${n} megválaszolt hozzászólás`], debrief: ['debriefs', () => 'Kampányértékelés kérése'],
};

export async function renderTasks(el, ctx) {
  const { state, store } = ctx;
  ctx.setTotals(null);
  const list = state.workspaces;
  if (!list.length) {
    el.innerHTML = `<div class="page-head"><h1>Feladatok</h1></div><section class="card empty"><div class="empty-icon">${icon('tasks')}</div><h2>Még nincs feladatod</h2><p>Amikor a tanárod kiad egy feladatot, itt jelenik meg.</p></section>`;
    return;
  }
  el.innerHTML = '<div class="page-head"><h1>Feladatok</h1></div><p class="muted">Betöltés…</p>';
  const items = await Promise.all(list.map(async (w) => ({ w, a: await assignmentOf(w.assignmentId) })));
  const current = state.ws?.id;
  el.innerHTML = `<div class="page-head"><h1>Feladatok</h1></div>
    <div style="display:flex;flex-direction:column;gap:16px">${items.filter((x) => x.a).map(({ w, a }) => card(w, a, w.id === current)).join('')}</div>`;

  el.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => { store.open(b.dataset.open); location.hash = 'kezdolap'; toast('Feladat megnyitva.'); }));
  el.querySelectorAll('form[data-submit]').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = f.querySelector('textarea').value.trim();
    const err = f.querySelector('.err');
    if (text.length < 20) { err.textContent = 'Írj legalább egy-két mondatot (min. 20 karakter).'; err.hidden = false; return; }
    f.querySelector('button').disabled = true;
    try { await call('submitWorkspace', { workspaceId: f.dataset.submit, text }); toast('Beadtad. A tanárod értékelése itt jelenik meg.'); }
    catch { f.querySelector('button').disabled = false; err.textContent = 'A beadás nem sikerült. Próbáld újra.'; err.hidden = false; }
  }));
}

function card(w, a, isCurrent) {
  const s = w.summary ?? {};
  const days = a.days ?? 14;
  const done = (w.simDay ?? 0) >= days;
  const status = w.status === 'submitted' ? ['chip-ok', 'Beadva'] : w.status === 'reopened' ? ['chip-warn', 'Visszanyitva javításra'] : done ? ['chip-learn', 'Lefutott, beadható'] : ['chip-learn', `Folyamatban · ${Math.min(w.simDay ?? 0, days)}/${days} nap`];
  const reqs = (a.requirements ?? []).map((r) => { const [k, l] = REQ[r.type] ?? []; return k ? { label: l(r.n), met: (s[k] ?? 0) >= (r.n ?? 1), value: s[k] ?? 0 } : null; }).filter(Boolean);
  const g = w.grade;
  const canSubmit = ['active', 'reopened'].includes(w.status);
  return `<article class="card brief">
    <div class="page-head"><h2 style="margin-right:auto">${esc(a.title)}</h2><span class="chip ${status[0]}">${status[1]}</span>
      ${isCurrent ? '<span class="chip chip-muted">Megnyitva</span>' : `<button class="btn btn-primary btn-sm" type="button" data-open="${w.id}">Megnyitás</button>`}</div>
    <p class="muted">${esc(a.company?.name ?? '')} · Cél: ${esc(OBJECTIVES[a.goal]?.label ?? '')}${a.target?.value ? ` (${fmt.int(a.target.value)})` : ''} · Keret: ${fmt.ft(a.budget ?? 0)} · ${days} nap${a.deadline ? ` · Határidő: <b>${new Date(a.deadline).toLocaleDateString('hu-HU')}</b>` : ''}${(w.memberUids ?? []).length > 1 ? ` · Csoportmunka (${w.memberUids.length} fő)` : ''}</p>
    ${reqs.length ? `<div><b>Kötelező elemek</b><ul class="why" style="margin-top:6px">${reqs.map((r) => `<li class="why-${r.met ? 'good' : 'bad'}"><span>${esc(r.label)} – most: ${r.value}</span></li>`).join('')}</ul></div>` : ''}
    ${g ? `<div class="alert alert-ok"><p><b>Értékelés: ${g.percent ?? '–'}%</b></p>${g.comment ? `<p style="margin-top:6px">${esc(g.comment)}</p>` : ''}</div>` : ''}
    ${w.submission?.text ? `<p class="help"><b>Az önértékelésed:</b> ${esc(w.submission.text)}</p>` : ''}
    ${canSubmit ? `<form data-submit="${w.id}" style="display:flex;flex-direction:column;gap:8px" novalidate>
      <label class="field" for="sub-${w.id}"><span>Beadás önértékeléssel: mi ment jól, és mit csinálnál másképp?</span>
      <textarea class="input" id="sub-${w.id}" maxlength="2000" placeholder="pl. A célzás jó volt, de túl gyakran állítottam a keretet, ezért sokáig tanult a kampány…"></textarea></label>
      <p class="err" hidden></p>
      <div><button class="btn btn-secondary" type="submit">Beadás</button> <span class="help">Beadás után a munkaterület csak olvasható.${done ? '' : ' Még nem futott le minden nap; beadhatod így is.'}</span></div></form>` : ''}
  </article>`;
}
