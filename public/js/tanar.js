// Teacher page (SPEC 8.): guard, shell, live data, and the five views.
import { currentUser, roleOf, signOutTo } from './session.js';
import { TEACHER_NAV } from './nav.js';
import { mountShell } from './shell.js';
import { createTeacherStore } from './teacher/store.js';
import { renderClasses } from './teacher/classes.js';
import { renderTasks } from './teacher/tasks.js';
import { renderResults, renderOverview, renderTeacherSettings } from './teacher/results.js';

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
  let last = 0;
  store.onChange(() => {
    // Don't redraw under the teacher's hands while typing in a page form (drawers are outside the page).
    const typing = document.activeElement?.matches?.('input, textarea, select') && shell.page.contains(document.activeElement);
    if (!typing || Date.now() - last > 4000) { last = Date.now(); shell.refresh(); }
  });
}
