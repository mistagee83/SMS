// Student app (SPEC 3.): guard, shell, workspace store, day stepping in the top bar, and the views.
import { doc, getDoc } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
import { db } from './firebase.js';
import { currentUser, roleOf, signOutTo } from './session.js';
import { STUDENT_NAV } from './nav.js';
import { mountShell, renderPlaceholder } from './shell.js';
import { createStore } from './ws.js';
import { wireGlossary } from './glossary-ui.js';
import { toast } from './ui.js';
import { icon } from './icons.js';
import { huDate } from './report.js';
import { fmt } from '/engines/sim/index.js';
import { render as renderAdsManager } from './pages/ads-manager.js';
import { openWizard } from './pages/wizard.js';
import { renderHome, renderAudiences, renderSettings, renderGlossary } from './pages/other.js';
import { renderContent, renderPlanner, renderInsights } from './pages/organic.js';
import { renderInbox } from './pages/inbox.js';
import { renderTasks } from './pages/tasks.js';
import { mountMissionPanel } from './tutorial-ui.js';

const user = await currentUser();
const role = await roleOf(user);
if (role === 'teacher') location.replace('/tanar');
else if (role !== 'student') location.replace('/');
else start();

async function start() {
  const snap = await getDoc(doc(db, 'students', user.uid));
  const me = snap.exists() ? snap.data() : {};
  const store = createStore(user.uid);
  let totals = null;
  wireGlossary(() => totals);

  const VIEWS = {
    kezdolap: renderHome, hirdeteskezelo: renderAdsManager, kozonsegek: renderAudiences,
    beallitasok: renderSettings, fogalomtar: renderGlossary,
    tartalom: renderContent, tervezo: renderPlanner, statisztikak: renderInsights, uzenetek: renderInbox, feladatok: renderTasks,
  };
  const ctx = {
    store,
    uid: user.uid,
    get state() { return store.state; },
    setTotals: (t) => { totals = t; },
    refresh: () => shell.refresh(),
    openWizard: (opts) => openWizard(ctx, opts),
  };

  const shell = mountShell(document.getElementById('shell'), {
    nav: STUDENT_NAV,
    roleLabel: 'Feladat betöltése…',
    noWorkspace: '',
    workspace: null,
    user: { name: me.displayName || me.username || 'Diák', sub: me.username ? `@${me.username}` : '' },
    renderPage: (entry, el) => {
      totals = null;
      store.markSeen(`route:${entry.id}`);
      if (store.state.loading) { el.innerHTML = '<p class="muted">Betöltés…</p>'; return; }
      if (VIEWS[entry.id]) VIEWS[entry.id](el, ctx); else renderPlaceholder(entry, el);
    },
    onSignOut: () => signOutTo('/'),
  });

  let busy = false;
  const drawTop = () => {
    const s = store.state;
    if (!s.ws) {
      shell.setWorkspace('Nincs megnyitott feladat', s.loading ? '' : 'A Feladatok menüben nyithatod meg a kiadott feladatot.');
      shell.topExtra.innerHTML = '';
      return;
    }
    const a = s.assignment ?? {};
    const days = a.days ?? 14;
    const simDay = s.ws.simDay ?? 0;
    const done = simDay >= days;
    shell.setWorkspace(s.ws.page?.name || a.company?.name || 'Munkaterület', `${a.title ?? ''}${s.ws.status === 'submitted' ? ' · beadva, csak olvasható' : ''}${s.workspaces.length > 1 ? ' · váltás: Feladatok' : ''}`);
    const spentPct = a.budget ? Math.min(100, Math.round(((a.budget - (s.ws.budgetLeft ?? a.budget)) / a.budget) * 100)) : 0;
    const can = store.canEdit() && !done && !busy;
    shell.topExtra.innerHTML = `<div class="day-controls">
      ${a.budget ? `<div class="budget-meter" title="Elköltött keret"><span>Keret: <b class="num">${fmt.ft(s.ws.budgetLeft ?? 0)}</b> maradt</span><span class="bar"><i style="width:${spentPct}%"></i></span></div>` : ''}
      <span class="simday">${done ? 'A feladat ideje lejárt' : `Szimulált nap: <strong class="num">${huDate(s.ws.simDate)}</strong> · ${simDay + 1}/${days}`}</span>
      <button class="btn btn-primary btn-sm" type="button" data-step="1"${can ? '' : ' disabled'}>${icon('play')}<span>Következő nap</span></button>
      <button class="btn btn-secondary btn-sm" type="button" data-step="7"${can ? '' : ' disabled'}>+7 nap</button>
      ${a.options?.allowRunToEnd === false ? '' : `<button class="btn btn-secondary btn-sm" type="button" data-step="end"${can ? '' : ' disabled'}>${icon('forward')}<span>Futtatás a végéig</span></button>`}
    </div>`;
  };
  shell.topExtra.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-step]');
    if (!b || busy) return;
    busy = true; drawTop();
    try {
      const r = await store.advance(b.dataset.step === 'end' ? 'end' : Number(b.dataset.step));
      toast(r.ran > 1 ? `${r.ran} nap lefutott. Elköltve: ${fmt.ft(r.spent)}.` : `Lefutott egy nap. Elköltve: ${fmt.ft(r.spent)}.`);
    } catch (err) {
      const msg = {
        finished: 'A feladat ideje lejárt, nincs több nap.', 'not-active': 'Ez a munkaterület már be van adva.',
        'run-to-end-off': 'Ennél a feladatnál napról napra kell haladni.', network: 'Nem érem el a szervert. Próbáld újra.',
      }[err.reason] ?? 'A léptetés nem sikerült. Próbáld újra.';
      toast(msg);
    } finally { busy = false; drawTop(); }
  });

  // Intro missions (SPEC 8.4): the step panel, and what the pages report (report opened, a term, …).
  const updateMission = mountMissionPanel(ctx);
  document.addEventListener('sms:seen', (e) => store.markSeen(e.detail));
  // A new student with nothing yet starts at Feladatok, where the intro missions are.
  let greeted = false;

  let last = 0;
  store.onChange(() => {
    if (!greeted && !store.state.loading) {
      greeted = true;
      if (!store.state.workspaces.length && !location.hash) location.hash = 'feladatok';
    }
    updateMission();
    drawTop();
    // Re-render the view on data changes, but not while the user is typing in it.
    const now = Date.now();
    const typing = document.activeElement?.matches?.('input, textarea, select') && shell.page.contains(document.activeElement);
    if (!typing || now - last > 4000) { last = now; shell.refresh(); }
  });
  drawTop();
}

