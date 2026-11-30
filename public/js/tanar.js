// Teacher page (SPEC 8.): guard, then the shell with the teacher menu. Views fill in from F6.
import { currentUser, roleOf, signOutTo } from './session.js';
import { TEACHER_NAV } from './nav.js';
import { mountShell, renderPlaceholder } from './shell.js';

const user = await currentUser();
const role = await roleOf(user);
if (role === 'student') location.replace('/app');
else if (role !== 'teacher') location.replace('/');
else {
  mountShell(document.getElementById('shell'), {
    nav: TEACHER_NAV,
    roleLabel: 'Tanári felület',
    noWorkspace: 'Osztályok, feladatok, eredmények',
    workspace: null,
    simDay: null,
    user: { name: user.displayName || 'Tanár', sub: user.email },
    renderPage: renderPlaceholder,
    onSignOut: () => signOutTo('/'),
  });
}
