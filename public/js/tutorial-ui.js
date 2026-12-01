// Intro mission panel (SPEC 8.4): the step list on the right (a bottom sheet on narrow screens), ticks from the
// workspace data, "Mutasd" that goes to the page and highlights where to click, and the end-of-mission summary.
// Also the shared highlight used by the teacher's intro panel.
import { missionOf, progress } from '/engines/tutorial/index.js';
import { esc, toast } from './ui.js';
import { termLink } from './glossary-ui.js';

let bubble = null;
let clearTimer = null;
let active = null; // { target, route } while a highlight is shown
let observer = null;

const findTarget = (route, target) => [...document.querySelectorAll(target)].find((x) => x.offsetParent !== null)
  ?? document.querySelector(`.nav-item[data-id="${route}"]`);

/** Goes to `route` and highlights the first element matching `target` (falls back to the menu item). */
export function showTarget(route, target) {
  if (route && location.hash.replace('#', '') !== route) location.hash = route;
  let tries = 0;
  const find = () => {
    const el = findTarget(route, target);
    if (!el && tries++ < 15) { setTimeout(find, 120); return; }
    if (el) highlight(el, route, target);
  };
  setTimeout(find, 80);
}

function highlight(el, route, target) {
  clearHighlight();
  // On narrow screens the menu is hidden: open it when the target is a menu item.
  if (el.closest('.side') && matchMedia('(max-width: 1000px)').matches) document.getElementById('menu-btn')?.click();
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  active = { route, target };
  bubble = document.createElement('div');
  bubble.className = 'tut-bubble';
  bubble.textContent = 'Itt találod';
  document.body.appendChild(bubble);
  mark(el);
  setTimeout(() => active && mark(findTarget(route, target)), 350);
  // Live data re-renders the page now and then: put the highlight back on the new element.
  observer = new MutationObserver(() => {
    if (!active) return;
    const now = findTarget(active.route, active.target);
    if (now && !now.classList.contains('tut-hl')) mark(now);
  });
  observer.observe(document.getElementById('page') ?? document.body, { childList: true, subtree: true });
  clearTimer = setTimeout(clearHighlight, 6000);
  setTimeout(() => document.addEventListener('click', clearHighlight, { once: true, capture: true }), 0);
}

function mark(el) {
  if (!el || !bubble) return;
  el.classList.add('tut-hl');
  const r = el.getBoundingClientRect();
  const w = bubble.offsetWidth;
  bubble.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + window.scrollX}px`;
  bubble.style.top = `${r.bottom + 10 + window.scrollY}px`;
}

function clearHighlight() {
  clearTimeout(clearTimer);
  observer?.disconnect();
  observer = null;
  active = null;
  document.querySelectorAll('.tut-hl').forEach((x) => x.classList.remove('tut-hl'));
  bubble?.remove();
  bubble = null;
}

/**
 * The shared panel element. opts: { title, sub, steps: [{ key, title, why, done, route, target }], done, total,
 * footer (HTML), collapsedKey } – re-rendered on every call; the open/closed state survives.
 */
export function createPanel({ onAction }) {
  const root = document.createElement('aside');
  root.className = 'tut-panel';
  root.setAttribute('aria-label', 'Küldetés');
  document.body.appendChild(root);
  // Phones start with the panel folded (it would cover most of the page); the choice is remembered.
  let collapsed = matchMedia('(max-width: 1100px)').matches;
  try { const v = localStorage.getItem('sms-tut-collapsed'); if (v != null) collapsed = v === '1'; } catch { /* private window */ }
  let model = null;
  let openKey = null;

  const draw = () => {
    if (!model) { root.hidden = true; document.body.classList.remove('has-tut', 'tut-collapsed'); return; }
    root.hidden = false;
    document.body.classList.add('has-tut');
    document.body.classList.toggle('tut-collapsed', collapsed);
    const next = model.steps.find((s) => !s.done);
    const pct = Math.round((model.done / model.total) * 100);
    if (collapsed) {
      root.innerHTML = `<button class="tut-tab" type="button" data-tut="expand" aria-expanded="false">
        <span class="tut-tab-title">${esc(model.title)}</span><span class="num">${model.done}/${model.total}</span>
        ${next ? `<small>Következő: ${esc(next.title)}</small>` : '<small>Kész!</small>'}</button>`;
      return;
    }
    const current = openKey ?? next?.key;
    root.innerHTML = `
      <div class="tut-head">
        <div><small>${esc(model.kicker)}</small><h2>${esc(model.title)}</h2></div>
        <button class="btn btn-text btn-sm" type="button" data-tut="collapse" aria-expanded="true" aria-label="Panel összecsukása">Elrejtés</button>
      </div>
      <p class="tut-lead">${esc(model.lead)}</p>
      <div class="tut-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${model.total}" aria-valuenow="${model.done}"><i style="width:${pct}%"></i></div>
      <ol class="tut-steps">${model.steps.map((s, i) => `
        <li class="${s.done ? 'done' : ''}${s.key === next?.key ? ' next' : ''}">
          <button type="button" class="tut-step" data-tut="toggle" data-key="${s.key}" aria-expanded="${s.key === current}">
            <span class="tut-mark" aria-hidden="true">${s.done ? '✓' : i + 1}</span><span>${esc(s.title)}</span>
            <span class="sr-only">${s.done ? '(kész)' : ''}</span></button>
          ${s.key === current ? `<div class="tut-why"><p>${esc(s.why)}</p>
            ${s.done ? '' : `<button class="btn btn-secondary btn-sm" type="button" data-tut="show" data-key="${s.key}">Mutasd</button>`}</div>` : ''}
        </li>`).join('')}</ol>
      ${model.footer ?? ''}`;
  };

  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tut]');
    if (!b) return;
    const act = b.dataset.tut;
    if (act === 'collapse' || act === 'expand') {
      collapsed = act === 'collapse';
      try { localStorage.setItem('sms-tut-collapsed', collapsed ? '1' : '0'); } catch { /* ignore */ }
      draw();
    } else if (act === 'toggle') {
      openKey = openKey === b.dataset.key ? '__none' : b.dataset.key;
      draw();
    } else if (act === 'show') {
      const s = model.steps.find((x) => x.key === b.dataset.key);
      // On a phone the open panel would cover the highlighted spot: fold it (not remembered).
      if (matchMedia('(max-width: 1100px)').matches) { collapsed = true; draw(); }
      if (s) showTarget(s.route, s.target);
    } else onAction?.(act, b);
  });

  return {
    set(m) {
      if (m && model && m.id !== model.id) openKey = null;
      model = m; draw();
    },
    expand() { collapsed = false; draw(); },
  };
}

/** The student's mission panel; call update() whenever the store changes. */
export function mountMissionPanel(ctx) {
  const panel = createPanel({
    onAction: async (act, b) => {
      if (act === 'next') {
        b.disabled = true;
        try { await ctx.store.startMission(Number(b.dataset.n)); location.hash = 'kezdolap'; toast('Elindult a következő küldetés.'); }
        catch (err) { b.disabled = false; toast(err.reason === 'locked' ? 'Előbb fejezd be ezt a küldetést.' : 'Nem sikerült elindítani. Próbáld újra.'); }
      } else if (act === 'tasks') location.hash = 'feladatok';
    },
  });

  return function update() {
    const s = ctx.state;
    const t = s.ws?.tutorial;
    const mission = t ? missionOf(t.mission) : null;
    if (!mission || !s.assignment) { panel.set(null); return; }
    const p = progress(mission, s);
    // Remember a finished mission on the workspace (the Feladatok cards and the teacher read it); celebrate once.
    if (p.complete && !(t.seen ?? []).includes('complete')) {
      ctx.store.markSeen('complete');
      panel.expand();
      toast(`Kész: ${mission.title}!`);
    }
    const footer = p.complete ? `<div class="tut-done">
        <h3>Kész! Ezt tanultad:</h3>
        <p>${mission.learned.map(([label, id]) => termLink(id, label)).join(' · ')}</p>
        ${mission.n < 3 ? `<button class="btn btn-primary" type="button" data-tut="next" data-n="${mission.n + 1}">Következő küldetés: ${esc(missionOf(mission.n + 1).title)}</button>`
          : '<p class="help">Mindhárom küldetés kész. Most már bármelyik feladatot megoldod.</p><button class="btn btn-secondary" type="button" data-tut="tasks">Feladatok</button>'}
      </div>` : '';
    panel.set({
      id: s.ws.id, kicker: `Bevezető · ${mission.n}/3. küldetés`, title: mission.title, lead: mission.lead,
      steps: p.steps, done: p.done, total: p.total, footer,
    });
  };
}
