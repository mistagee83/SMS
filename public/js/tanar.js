// Teacher page (SPEC 8.): guard, shell, live data, and the five views.
import { currentUser, roleOf, signOutTo } from './session.js';
import { TEACHER_NAV } from './nav.js';
import { mountShell } from './shell.js';
import { createTeacherStore } from './teacher/store.js';
import { renderClasses } from './teacher/classes.js';
import { renderTasks } from './teacher/tasks.js';
import { renderResults, renderOverview, renderTeacherSettings } from './teacher/results.js';
import { printSlips } from './teacher/classes.js';
import { createPanel } from './tutorial-ui.js';
import { TEACHER_STEPS } from '/engines/tutorial/index.js';
import { toast } from './ui.js';

const user = await currentUser();
const role = await roleOf(user);
if (role === 'student') location.replace('/app');
else if (role !== 'teacher') location.replace('/');
else {
  const store = createTeacherStore();
  const VIEWS = { attekintes: renderOverview, osztalyok: renderClasses, feladatok: renderTasks, eredmenyek: renderResults, beallitasok: renderTeacherSettings };
  const ctx = { store, get state() { return store.state; }, refresh: () => shell.refresh() };
  const shell = mountShell(document.getElementById('shell'), {
    nav: TEACHER_NAV,
    roleLabel: 'Tanári felület',
    noWorkspace: 'Osztályok, feladatok, eredmények',
    workspace: null,
    user: { name: user.displayName || 'Tanár', sub: user.email },
    renderPage: (entry, el) => {
      if (store.state.loading) { el.innerHTML = '<p class="muted">Betöltés…</p>'; return; }
      VIEWS[entry.id]?.(el, ctx);
    },
    onSignOut: () => signOutTo('/'),
  });
  // Teacher intro (SPEC 8.4): the same step panel, until the teacher closes it (the top bar reopens it).
  let creating = false;
  const panel = createPanel({
    onAction: async (act, b) => {
      if (act === 'close') { store.setTutorialClosed(true); return; }
      if (act !== 'practice' || creating) return;
      creating = true; b.disabled = true; b.textContent = 'Létrehozás…';
      try {
        const taken = new Set(store.state.classes.map((c) => c.code));
        let code = 'proba', i = 2;
        while (taken.has(code)) code = `proba${i++}`;
        const c = await store.call('createClass', { name: 'Próbaosztály', code, year: '' });
        const r = await store.call('createStudents', { classId: c.id, names: 'Próba Diák' });
        printSlips({ name: 'Próbaosztály' }, r.students.map((x) => ({ name: x.name, username: x.username, password: x.password })));
        toast('Kész a próbaosztály. A jelszót most látod: nyisd meg privát ablakban a belépőoldalt, és lépj be diákként.');
      } catch { toast('Nem sikerült létrehozni a próbaosztályt.'); b.disabled = false; b.textContent = 'Próbaosztály létrehozása'; }
      finally { creating = false; }
    },
  });
  const drawTutorial = () => {
    const st = store.state;
    shell.topExtra.innerHTML = st.tutorial.closed ? '<button class="btn btn-secondary btn-sm" type="button" id="tut-open">Bevezető</button>' : '';
    shell.topExtra.querySelector('#tut-open')?.addEventListener('click', () => store.setTutorialClosed(false));
    if (st.loading || st.tutorial.closed) { panel.set(null); return; }
    const data = { classes: st.classes, students: st.students, assignments: st.assignments, workspaces: st.workspaces, seen: st.tutorial.seen ?? [] };
    const steps = TEACHER_STEPS.map((x) => { let done = false; try { done = Boolean(x.check(data)); } catch { /* not yet */ } return { ...x, done }; });
    const done = steps.filter((x) => x.done).length;
    const footer = `<div class="tut-done">
      ${st.classes.some((c) => c.name === 'Próbaosztály') ? '' : '<button class="btn btn-primary" type="button" data-tut="practice">Próbaosztály létrehozása</button>'}
      ${done === steps.length ? '<p><b>Kész!</b> A próbaosztályt az Osztályok oldalon törölheted, vagy megtarthatod a kipróbáláshoz.</p>' : ''}
      <button class="btn btn-text btn-sm" type="button" data-tut="close">Bevezető bezárása</button>
      <p class="help">A diákok automatikusan megkapják a saját bevezető küldetéseiket (Feladatok menü). A haladásukat az Osztályok oldalon látod.</p></div>`;
    panel.set({ id: 'teacher', kicker: 'Tanári bevezető', title: 'Első óra előtt', lead: 'Egy próbaosztállyal végigmész azon, amit egy valódi órán csinálsz.', steps, done, total: steps.length, footer });
  };
  document.addEventListener('sms:seen', (e) => store.markSeen(e.detail));

  let last = 0;
  store.onChange(() => {
    drawTutorial();
    // Don't redraw under the teacher's hands while typing in a page form (drawers are outside the page).
    const typing = document.activeElement?.matches?.('input, textarea, select') && shell.page.contains(document.activeElement);
    if (!typing || Date.now() - last > 4000) { last = Date.now(); shell.refresh(); }
  });
}
