// Student app (SPEC 3.): guard, then the shell with the nine menu views. Views fill in from F3.
import { doc, getDoc } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
import { db } from './firebase.js';
import { currentUser, roleOf, signOutTo } from './session.js';
import { STUDENT_NAV } from './nav.js';
import { mountShell, renderPlaceholder } from './shell.js';

const user = await currentUser();
const role = await roleOf(user);
if (role === 'teacher') location.replace('/tanar');
else if (role !== 'student') location.replace('/');
else {
  const snap = await getDoc(doc(db, 'students', user.uid));
  const me = snap.exists() ? snap.data() : {};
  mountShell(document.getElementById('shell'), {
    nav: STUDENT_NAV,
    roleLabel: 'Nincs megnyitott feladat',
    noWorkspace: 'A Feladatok menüben nyithatod meg a kiadott feladatot.',
    workspace: null,
    simDay: null,
    user: { name: me.displayName || me.username || 'Diák', sub: me.username ? `@${me.username}` : '' },
    renderPage: renderPlaceholder,
    onSignOut: () => signOutTo('/'),
  });
}
